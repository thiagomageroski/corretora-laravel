<?php

namespace App\Domain\Promotions;

use App\Domain\Audit\AuditLogger;
use App\Enums\DepositStatus;
use App\Enums\Environment;
use App\Enums\TradeResult;
use App\Models\Deposit;
use App\Models\Promotion;
use App\Models\TradingPosition;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;

/**
 * Personal coupons from the loyalty levels (config platform.bonus.levels,
 * edited on the admin Promotions page).
 *
 * Every new client gets the welcome coupon, valid for coupon_days counted
 * from the sign-up. Each higher level gives one coupon, valid for coupon_days
 * from when it is earned, once the client's credited deposits and real
 * trading volume (stakes of won or lost real trades) reach the level. Coupons
 * are issued at most once per client and level, and only that client can use
 * them. A level switched off issues nothing until switched back on.
 */
class LoyaltyCoupons
{
    /** No 0/O nor 1/I, so a code read aloud or retyped stays right. */
    private const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public function __construct(private AuditLogger $audit) {}

    /**
     * @return array<string, array{name: string, prefix: string, bonus_bps: int, max_bonus_cents: int, min_deposit_cents: int, deposited_cents: int, volume_cents: int, enabled: bool}>
     */
    public function levels(): array
    {
        return config('platform.bonus.levels');
    }

    /**
     * What the client did that counts for the levels.
     *
     * @return array{deposited_cents: int, volume_cents: int}
     */
    public function progress(User $user): array
    {
        return [
            'deposited_cents' => (int) Deposit::query()->where('user_id', $user->id)->where('status', DepositStatus::Completed)->sum('amount_cents'),
            'volume_cents' => (int) TradingPosition::query()
                ->where('user_id', $user->id)
                ->whereIn('result', [TradeResult::Won->value, TradeResult::Lost->value])
                ->whereHas('wallet.account', fn ($query) => $query->where('environment', Environment::Real->value)->where('scope', ''))
                ->sum('stake_cents'),
        ];
    }

    /**
     * Issue the coupons the client is entitled to and does not have yet.
     */
    public function issueEarned(User $user): void
    {
        $issued = Promotion::query()->where('user_id', $user->id)->whereNotNull('tier')->pluck('tier')->all();
        $progress = null;
        $days = (int) config('platform.bonus.coupon_days');

        foreach ($this->levels() as $tier => $level) {
            if (in_array($tier, $issued, true) || ! ($level['enabled'] ?? true)) {
                continue;
            }

            if ($tier === 'welcome') {
                $endsAt = CarbonImmutable::parse($user->created_at)->addDays($days);

                if ($endsAt->isFuture()) {
                    $this->issue($user, $tier, $level, CarbonImmutable::parse($user->created_at), $endsAt);
                }

                continue;
            }

            $progress ??= $this->progress($user);

            if ($progress['deposited_cents'] >= $level['deposited_cents'] && $progress['volume_cents'] >= $level['volume_cents']) {
                $this->issue($user, $tier, $level, now()->toImmutable(), now()->toImmutable()->addDays($days));
            }
        }
    }

    /**
     * @param  array{name: string, prefix: string, bonus_bps: int, max_bonus_cents: int, min_deposit_cents: int}  $level
     */
    private function issue(User $user, string $tier, array $level, CarbonImmutable $startsAt, CarbonImmutable $endsAt): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            try {
                $promotion = Promotion::query()->create([
                    'user_id' => $user->id,
                    'tier' => $tier,
                    'code' => $level['prefix'].'-'.$this->randomSuffix(),
                    ...self::texts($tier, $level),
                    'bonus_bps' => $level['bonus_bps'],
                    'max_bonus_cents' => $level['max_bonus_cents'],
                    'min_deposit_cents' => $level['min_deposit_cents'],
                    'rollover_multiplier' => (int) config('platform.bonus.rollover_multiplier'),
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'max_redemptions' => 1,
                    'is_public' => false,
                    'is_active' => true,
                ]);
            } catch (UniqueConstraintViolationException) {
                // Another request issued this level at the same time, or the code collided: look again.
                if (Promotion::query()->where('user_id', $user->id)->where('tier', $tier)->exists()) {
                    return;
                }

                continue;
            }

            $this->audit->record('bonus.coupon_issued', $promotion, context: ['user_id' => $user->id, 'tier' => $tier]);

            return;
        }
    }

    /**
     * The title and description a level's coupon shows to the client.
     *
     * @param  array{name: string, bonus_bps: int}  $level
     * @return array{title: string, description: string}
     */
    public static function texts(string $tier, array $level): array
    {
        $percent = rtrim(rtrim(number_format($level['bonus_bps'] / 100, 2, ',', ''), '0'), ',');

        return $tier === 'welcome'
            ? ['title' => "Bônus de boas-vindas de {$percent}%", 'description' => "Seu presente de boas-vindas: {$percent}% a mais no seu depósito."]
            : ['title' => "Bônus de {$percent}% · Nível {$level['name']}", 'description' => "Você chegou ao nível {$level['name']}: {$percent}% a mais no seu próximo depósito."];
    }

    private function randomSuffix(): string
    {
        return collect(range(1, 6))->map(fn (): string => self::CODE_ALPHABET[random_int(0, strlen(self::CODE_ALPHABET) - 1)])->implode('');
    }
}
