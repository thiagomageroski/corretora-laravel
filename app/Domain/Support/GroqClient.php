<?php

namespace App\Domain\Support;

use App\Domain\Support\Contracts\SupportModel;
use App\Domain\Support\Data\ModelReply;
use App\Domain\Support\Data\ToolCall;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Groq chat completions. The free plan never charges: over its limits it
 * answers 429, so the model rests for as long as Groq asks and the next one on
 * the list, which has limits of its own, takes over.
 */
class GroqClient implements SupportModel
{
    private const PAUSE_CACHE_PREFIX = 'groq:paused:';

    private const DEFAULT_PAUSE_SECONDS = 60;

    private const MAX_PAUSE_SECONDS = 3_600;

    /** Room for the reasoning, which counts as output, and a short answer. */
    private const MAX_COMPLETION_TOKENS = 1_000;

    public function isAvailable(): bool
    {
        return filled(config('services.groq.key')) && $this->restedModels() !== [];
    }

    public function reply(array $messages, array $tools, bool $mayUseTools): ModelReply
    {
        if (blank(config('services.groq.key'))) {
            throw new SupportModelUnavailable('not_configured');
        }

        $failure = new SupportModelUnavailable('rate_limited', 429);

        foreach ($this->restedModels() as $model) {
            try {
                $response = $this->send($model, $messages, $tools, $mayUseTools);
            } catch (ConnectionException) {
                throw new SupportModelUnavailable('connection');
            }

            if ($response->successful()) {
                return $this->parse($response);
            }

            if ($response->status() === 429) {
                $this->pause($model, $response);

                continue;
            }

            $failure = new SupportModelUnavailable('http_error', $response->status());

            // The key itself was refused: another model would get the same answer.
            if (in_array($response->status(), [401, 403], true)) {
                break;
            }
        }

        throw $failure;
    }

    /**
     * @param  list<array<string, mixed>>  $messages
     * @param  list<array<string, mixed>>  $tools
     */
    private function send(string $model, array $messages, array $tools, bool $mayUseTools): Response
    {
        return Http::baseUrl(rtrim((string) config('services.groq.base_url'), '/'))
            ->withToken((string) config('services.groq.key'))
            ->acceptJson()
            ->asJson()
            ->connectTimeout(5)
            ->timeout((int) config('services.groq.timeout_seconds'))
            ->post('/chat/completions', [
                'model' => $model,
                'messages' => $messages,
                'tools' => $tools,
                'tool_choice' => $mayUseTools ? 'auto' : 'none',
                'temperature' => 0.4,
                'max_completion_tokens' => self::MAX_COMPLETION_TOKENS,
                ...$this->reasoningOptions($model),
            ]);
    }

    /**
     * Each family hides its reasoning in its own way and refuses the options of the others.
     *
     * @return array<string, mixed>
     */
    private function reasoningOptions(string $model): array
    {
        return match (true) {
            str_starts_with($model, 'openai/gpt-oss') => ['reasoning_effort' => 'low', 'include_reasoning' => false],
            str_starts_with($model, 'qwen/') => ['reasoning_format' => 'hidden'],
            default => [],
        };
    }

    private function parse(Response $response): ModelReply
    {
        $text = trim((string) $response->json('choices.0.message.content'));
        $calls = collect((array) $response->json('choices.0.message.tool_calls'))
            ->filter(fn (mixed $call): bool => is_array($call) && filled($call['id'] ?? null) && filled($call['function']['name'] ?? null))
            ->map(function (array $call): ToolCall {
                $arguments = json_decode((string) ($call['function']['arguments'] ?? ''), true);

                return new ToolCall((string) $call['id'], (string) $call['function']['name'], is_array($arguments) ? $arguments : []);
            })
            ->values()
            ->all();

        if ($text === '' && $calls === []) {
            throw new SupportModelUnavailable('empty_reply');
        }

        return new ModelReply($text, $calls);
    }

    /**
     * @return list<string>
     */
    private function restedModels(): array
    {
        return array_values(array_filter(
            (array) config('services.groq.models'),
            fn (string $model): bool => ! Cache::has(self::PAUSE_CACHE_PREFIX.$model),
        ));
    }

    private function pause(string $model, Response $response): void
    {
        $seconds = (int) ceil((float) ($response->header('Retry-After') ?: self::DEFAULT_PAUSE_SECONDS));
        $seconds = min(max($seconds, 1), self::MAX_PAUSE_SECONDS);

        Cache::put(self::PAUSE_CACHE_PREFIX.$model, true, $seconds);
        Log::notice('Groq rate limit reached', ['model' => Str::limit($model, 60), 'pause_seconds' => $seconds]);
    }
}
