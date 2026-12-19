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
 * the list, which has limits of its own, takes over. A model that is down
 * rests too, so clients do not wait for it one after the other.
 */
class GroqClient implements SupportModel
{
    private const PAUSE_CACHE_PREFIX = 'groq:paused:';

    private const DEFAULT_PAUSE_SECONDS = 60;

    private const MAX_PAUSE_SECONDS = 3_600;

    private const OUTAGE_PAUSE_SECONDS = 30;

    /** Room for the reasoning, which counts as output, and a short answer. */
    private const MAX_COMPLETION_TOKENS = 1_000;

    public function isAvailable(): bool
    {
        return $this->readyModels() !== [];
    }

    public function reply(array $messages, array $tools, bool $mayUseTools): ModelReply
    {
        $failure = new SupportModelUnavailable('no_model_ready');

        foreach ($this->readyModels() as $model) {
            try {
                $response = $this->send($model, $messages, $tools, $mayUseTools);
            } catch (ConnectionException) {
                $this->pause($model, self::OUTAGE_PAUSE_SECONDS, 'connection');
                $failure = new SupportModelUnavailable('connection');

                continue;
            }

            $reply = $response->successful() ? $this->parse($response) : null;

            if ($reply !== null) {
                return $reply;
            }

            $failure = new SupportModelUnavailable($response->successful() ? 'empty_reply' : 'http_error', $response->status());

            if ($response->tooManyRequests()) {
                $this->pause($model, (int) ceil((float) ($response->header('Retry-After') ?: self::DEFAULT_PAUSE_SECONDS)), 'rate_limit');
            } elseif ($response->serverError() || $response->unauthorized() || $response->forbidden()) {
                $this->pause($model, self::OUTAGE_PAUSE_SECONDS, "http_{$response->status()}");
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
            // The conversation goes to the configured address and nowhere else.
            ->withoutRedirecting()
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

    /**
     * Null when there is nothing to use in the response.
     */
    private function parse(Response $response): ?ModelReply
    {
        $text = $response->json('choices.0.message.content');
        $text = is_string($text) ? trim($text) : '';
        $calls = collect((array) $response->json('choices.0.message.tool_calls'))
            ->filter(fn (mixed $call): bool => is_string($call['id'] ?? null) && is_string($call['function']['name'] ?? null))
            ->map(function (array $call): ToolCall {
                $arguments = $call['function']['arguments'] ?? null;
                $arguments = is_string($arguments) ? json_decode($arguments, true) : null;

                return new ToolCall($call['id'], $call['function']['name'], is_array($arguments) ? $arguments : []);
            })
            ->values()
            ->all();

        return $text === '' && $calls === [] ? null : new ModelReply($text, $calls);
    }

    /**
     * The configured models that are not resting; none without a key.
     *
     * @return list<string>
     */
    private function readyModels(): array
    {
        return blank(config('services.groq.key')) ? [] : array_values(array_filter(
            (array) config('services.groq.models'),
            fn (string $model): bool => ! Cache::has(self::PAUSE_CACHE_PREFIX.$model),
        ));
    }

    private function pause(string $model, int $seconds, string $reason): void
    {
        $seconds = min(max($seconds, 1), self::MAX_PAUSE_SECONDS);

        Cache::put(self::PAUSE_CACHE_PREFIX.$model, true, $seconds);
        Log::notice('Groq model paused', ['model' => Str::limit($model, 60), 'reason' => $reason, 'pause_seconds' => $seconds]);
    }
}
