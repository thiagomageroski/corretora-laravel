<?php

namespace App\Domain\Support;

use App\Support\Money;
use Illuminate\Support\Str;

/**
 * The help topics in lang/{locale}/support.php, searched by the words of a
 * question. Limits and rates come from the live platform settings, so an
 * answer never drifts from what the platform enforces.
 */
class KnowledgeBase
{
    /** Words are compared by their first letters, so "depositar" finds "depósito". */
    private const STEM_LENGTH = 5;

    private const MIN_WORD_LENGTH = 3;

    private const QUESTION_WEIGHT = 3;

    private const KEYWORD_WEIGHT = 2;

    private const ANSWER_WEIGHT = 1;

    /** Below this, the match is a coincidence of common words. */
    private const MIN_SCORE = 3.0;

    /** Words of every question, in the three languages, that say nothing about its subject. */
    private const STOP_WORDS = [
        'como', 'com', 'que', 'qual', 'quais', 'quanto', 'quantos', 'quando', 'onde', 'por', 'porque', 'para', 'pra', 'uma', 'uns', 'dos', 'das', 'nos', 'nas', 'meu', 'minha', 'meus', 'minhas', 'seu', 'sua', 'esta', 'esse', 'essa', 'isso', 'ele', 'ela', 'voce', 'nao', 'sim', 'mais', 'muito', 'tem', 'ter', 'ser', 'sao', 'foi', 'faco', 'fazer', 'faz', 'posso', 'pode', 'quero', 'queria', 'saber', 'preciso', 'ola', 'bom', 'dia', 'boa', 'tarde', 'noite', 'obrigado', 'obrigada', 'favor', 'ajuda',
        'the', 'and', 'how', 'what', 'when', 'where', 'why', 'who', 'which', 'can', 'could', 'does', 'did', 'are', 'was', 'for', 'from', 'with', 'this', 'that', 'there', 'you', 'your', 'have', 'has', 'want', 'need', 'know', 'please', 'hello', 'thanks', 'thank', 'much', 'many', 'help', 'get', 'not', 'will',
        'los', 'las', 'una', 'unos', 'del', 'por', 'cual', 'cuales', 'cuanto', 'cuando', 'donde', 'mis', 'sus', 'este', 'ese', 'eso', 'hago', 'hacer', 'puedo', 'puede', 'quiero', 'necesito', 'hola', 'buenos', 'dias', 'gracias', 'tengo', 'tiene', 'hay', 'son', 'fue', 'ayuda',
    ];

    /**
     * The topics closest to the question, best first, in the active language.
     *
     * @return list<array{id: string, question: string, answer: string}>
     */
    public function search(string $question, int $limit): array
    {
        $words = self::stems($question);

        if ($words === []) {
            return [];
        }

        $topics = $this->topics();
        $fields = array_map(fn (array $topic): array => [
            [self::QUESTION_WEIGHT, self::stems($topic['question'])],
            [self::KEYWORD_WEIGHT, self::stems($topic['keywords'])],
            [self::ANSWER_WEIGHT, self::stems($topic['answer'])],
        ], $topics);

        $scores = array_fill_keys(array_keys($topics), 0.0);

        foreach ($words as $word) {
            $matches = [];

            foreach ($fields as $id => $weighted) {
                $weight = array_sum(array_map(fn (array $field): int => in_array($word, $field[1], true) ? $field[0] : 0, $weighted));

                if ($weight > 0) {
                    $matches[$id] = $weight;
                }
            }

            // A word found in few topics says more than one found in many.
            foreach ($matches as $id => $weight) {
                $scores[$id] += $weight * log(1 + count($topics) / count($matches));
            }
        }

        arsort($scores);

        return collect($scores)
            ->filter(fn (float $score): bool => $score >= self::MIN_SCORE)
            ->take($limit)
            ->map(fn (float $score, string $id): array => ['id' => $id, 'question' => $topics[$id]['question'], 'answer' => $topics[$id]['answer']])
            ->values()
            ->all();
    }

    /**
     * @return array<string, array{question: string, keywords: string, answer: string}>
     */
    public function topics(): array
    {
        $topics = __('support.topics', $this->facts());

        return is_array($topics) ? $topics : [];
    }

    /**
     * The live values behind the :placeholders of the topics.
     *
     * @return array<string, string>
     */
    public function facts(): array
    {
        $real = config('platform.real');
        $trading = config('platform.trading');
        $payoutBps = (int) $trading['default_payout_bps'];

        return [
            'min_deposit' => Money::format((int) $real['min_deposit_cents']),
            'max_deposit' => Money::format((int) $real['max_deposit_cents']),
            'deposit_minutes' => (string) $real['deposit_expiry_minutes'],
            'min_withdrawal' => Money::format((int) $real['min_withdrawal_cents']),
            'max_withdrawal' => Money::format((int) $real['max_withdrawal_cents']),
            'daily_withdrawal' => Money::format((int) $real['daily_withdrawal_limit_cents']),
            'withdrawal_fee' => __($real['withdrawal_fee_paid_by_user'] ? 'support.withdrawal_fee_user' : 'support.withdrawal_fee_platform'),
            'minimum_age' => (string) $real['minimum_age'],
            'min_stake' => Money::format((int) $trading['min_stake_cents']),
            'max_stake' => Money::format((int) $trading['max_stake_cents']),
            'max_open' => (string) $trading['max_open_positions'],
            'durations' => implode(', ', array_map(self::duration(...), $trading['durations_seconds'])),
            'grace' => (string) $trading['settlement_grace_seconds'],
            'payout' => self::percent($payoutBps),
            'break_even' => self::percent((int) ceil(10_000 / (1 + $payoutBps / 10_000))),
            'rollover' => (string) config('platform.bonus.rollover_multiplier'),
            'coupon_days' => (string) config('platform.bonus.coupon_days'),
        ];
    }

    /**
     * Basis points as people read them: 8500 is "85%".
     */
    public static function percent(int $basisPoints): string
    {
        return str_replace('.', ',', (string) round($basisPoints / 100, 1)).'%';
    }

    /**
     * Text in lower case, without accents or punctuation.
     */
    public static function normalize(string $text): string
    {
        return trim((string) preg_replace('/[^a-z0-9]+/', ' ', Str::lower(Str::ascii($text))));
    }

    /**
     * @return list<string>
     */
    private static function stems(string $text): array
    {
        $words = array_filter(
            explode(' ', self::normalize($text)),
            fn (string $word): bool => strlen($word) >= self::MIN_WORD_LENGTH && ! in_array($word, self::STOP_WORDS, true),
        );

        return array_values(array_unique(array_map(fn (string $word): string => substr($word, 0, self::STEM_LENGTH), $words)));
    }

    private static function duration(int $seconds): string
    {
        return $seconds < 3600 ? intdiv($seconds, 60).' min' : intdiv($seconds, 3600).' h';
    }
}
