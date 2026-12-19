<?php

namespace App\Domain\Support;

use App\Domain\Support\Contracts\SupportModel;
use App\Domain\Support\Data\ModelReply;
use App\Domain\Support\Data\SupportContext;
use App\Domain\Support\Data\SupportReply;
use App\Domain\Support\Data\ToolCall;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Answers a client in the support chat. The language model writes the answer
 * from the help topics and, when the question is about the client's account,
 * from read-only lookups. Whenever it cannot (no key, free limit reached,
 * provider down), the closest help topics are the answer.
 */
class SupportAgent
{
    /** Topics sent to the model with each question; more would burn the free token limit. */
    private const TOPICS_FOR_MODEL = 4;

    private const TOPICS_FOR_CLIENT = 2;

    /** Rounds of lookups before the model has to answer with what it has. */
    private const MAX_LOOKUP_ROUNDS = 2;

    private const MAX_LOOKUPS_PER_ROUND = 3;

    private const MAX_HISTORY_MESSAGES = 8;

    private const MAX_HISTORY_CHARACTERS = 500;

    private const MAX_ANSWER_CHARACTERS = 2_000;

    public function __construct(
        private SupportModel $model,
        private SupportPrompt $prompt,
        private SupportTools $tools,
        private KnowledgeBase $knowledge,
    ) {}

    /**
     * @param  list<array{role: string, text: string}>  $history  Earlier messages, oldest first.
     */
    public function reply(SupportContext $context, string $message, array $history = []): SupportReply
    {
        if (! $this->model->isAvailable() || ! $this->takeFromDailyAllowance($context->user)) {
            return $this->fromHelpCenter($message);
        }

        $cards = [];

        try {
            return $this->fromModel($context, $this->conversation($context, $message, $history), $cards);
        } catch (SupportModelUnavailable $unavailable) {
            Log::warning('Support assistant unavailable', ['reason' => $unavailable->reason, 'status' => $unavailable->httpStatus]);

            return $cards === []
                ? $this->fromHelpCenter($message)
                : new SupportReply(__('Aqui está o que encontrei na sua conta:'), SupportReply::SOURCE_HELP_CENTER, array_values($cards));
        }
    }

    /**
     * Let the model look things up until it answers.
     *
     * @param  list<array<string, mixed>>  $messages
     * @param  array<string, array<string, mixed>>  $cards  Filled as lookups run, so they survive a failure of the model.
     *
     * @throws SupportModelUnavailable
     */
    private function fromModel(SupportContext $context, array $messages, array &$cards): SupportReply
    {
        for ($round = 0; ; $round++) {
            $mayUseTools = $round < self::MAX_LOOKUP_ROUNDS;
            $reply = $this->model->reply($messages, $this->tools->definitions(), $mayUseTools);

            if ($reply->toolCalls === [] || ! $mayUseTools) {
                break;
            }

            $calls = array_slice($reply->toolCalls, 0, self::MAX_LOOKUPS_PER_ROUND);
            $messages[] = $this->assistantTurn($reply, $calls);

            foreach ($calls as $call) {
                $result = $this->tools->run($call, $context);
                $messages[] = ['role' => 'tool', 'tool_call_id' => $call->id, 'name' => $call->name, 'content' => self::json($result->forModel)];

                if ($result->card !== null) {
                    // The same kind of lookup again refines the first one.
                    $cards[$call->name.':'.($result->card['account'] ?? '')] = $result->card;
                }
            }
        }

        $text = Str::limit(ChatSanitizer::fromModel($reply->text), self::MAX_ANSWER_CHARACTERS);

        if ($text === '') {
            throw new SupportModelUnavailable('empty_reply');
        }

        return new SupportReply($text, SupportReply::SOURCE_ASSISTANT, array_values($cards));
    }

    private function fromHelpCenter(string $message): SupportReply
    {
        $topics = $this->knowledge->search($message, self::TOPICS_FOR_CLIENT);

        return new SupportReply(
            $topics === [] ? __('Não encontrei uma resposta para isso na central de ajuda. Tente perguntar com outras palavras.') : __('Encontrei isto na central de ajuda:'),
            SupportReply::SOURCE_HELP_CENTER,
            articles: $topics,
        );
    }

    /**
     * Everything the model reads before its first answer.
     *
     * @param  list<array{role: string, text: string}>  $history
     * @return list<array<string, mixed>>
     */
    private function conversation(SupportContext $context, string $message, array $history): array
    {
        $earlier = array_map(fn (array $entry): array => [
            'role' => $entry['role'],
            'content' => Str::limit(ChatSanitizer::fromClient($entry['text']), self::MAX_HISTORY_CHARACTERS),
        ], array_slice($history, -self::MAX_HISTORY_MESSAGES));

        return [
            ['role' => 'system', 'content' => $this->prompt->instructions()],
            ...$earlier,
            ['role' => 'system', 'content' => $this->prompt->briefing($context, $this->topics($message, $history))],
            ['role' => 'user', 'content' => ChatSanitizer::fromClient($message)],
        ];
    }

    /**
     * The topics closest to the question. A follow-up such as "and how long
     * does it take?" only makes sense with the question before it, so the
     * topics of that one come along.
     *
     * @param  list<array{role: string, text: string}>  $history
     * @return list<array{id: string, question: string, answer: string}>
     */
    private function topics(string $message, array $history): array
    {
        $topics = $this->knowledge->search($message, self::TOPICS_FOR_MODEL);
        $earlier = collect($history)->last(fn (array $entry): bool => $entry['role'] === 'user');

        if ($earlier === null) {
            return $topics;
        }

        return collect($topics)
            ->take(self::TOPICS_FOR_MODEL - 1)
            ->concat($this->knowledge->search($earlier['text'], 2))
            ->unique('id')
            ->take(self::TOPICS_FOR_MODEL)
            ->values()
            ->all();
    }

    /**
     * @param  list<ToolCall>  $calls
     * @return array<string, mixed>
     */
    private function assistantTurn(ModelReply $reply, array $calls): array
    {
        return [
            'role' => 'assistant',
            'content' => $reply->text,
            'tool_calls' => array_map(fn (ToolCall $call): array => [
                'id' => $call->id,
                'type' => 'function',
                'function' => ['name' => $call->name, 'arguments' => self::json((object) $call->arguments)],
            ], $calls),
        ];
    }

    /**
     * Each client has a share of the day's answers, so one person cannot use
     * up the free limit that everyone depends on.
     */
    private function takeFromDailyAllowance(User $user): bool
    {
        return RateLimiter::attempt(
            "support-assistant:{$user->id}",
            (int) config('services.groq.daily_answers_per_user'),
            fn (): bool => true,
            86_400,
        ) !== false;
    }

    private static function json(mixed $value): string
    {
        return (string) json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    }
}
