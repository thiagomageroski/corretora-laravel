<?php

namespace App\Domain\Promotions;

use App\Domain\Audit\AuditLogger;
use App\Domain\Wallet\LedgerService;
use App\Enums\DepositStatus;
use App\Enums\LedgerEntryType;
use App\Enums\TradeResult;
use App\Models\BonusGrant;
use App\Models\Deposit;
use App\Models\PositionBonusAllocation;
use App\Models\Promotion;
use App\Models\TradingPosition;
use App\Models\User;
use App\Models\Wallet;
use App\Support\Money;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

/**
 * Deposit bonuses from coupons, kept apart from real money.
 *
 * A coupon is checked when the PIX charge is created and its bonus is credited
 * only when the deposit itself is, after the provider confirmed the payment.
 * Each bonus has a balance of its own inside the real wallet:
 *
 * - trades spend real money first and bonus money only after it, and what a
 *   trade took from a bonus goes back to that bonus when it settles;
 * - bonus money cannot be withdrawn nor pay tournament fees;
 * - settled trades (won or lost) count towards the required volume of
 *   rollover_multiplier times the deposit plus the bonus, filling the oldest
 *   bonus first; once it is reached and no trade holds its money, up to the
 *   bonus amount becomes real money and the rest of the bonus balance goes;
 * - canceling, or a refunded deposit, takes the bonus balance back, and so
 *   does any later return of a trade it was in.
 *
 * Every change to a bonus happens while its wallet row is locked.
 */
class BonusService
{
    public function __construct(
        private LedgerService $ledger,
        private AuditLogger $audit,
    ) {}

    /**
     * The coupon behind a code, if this client may use it on this deposit.
     *
     * @throws BonusRejected
     */
    public function couponFor(User $user, string $code, ?int $depositCents = null): Promotion
    {
        $promotion = Promotion::query()->where('code', Promotion::normalizeCode($code))->first();

        // Someone else's personal coupon does not exist as far as this client knows.
        if ($promotion === null || ($promotion->isPersonal() && $promotion->user_id !== $user->id)) {
            throw new BonusRejected('coupon_not_found');
        }

        $this->assertUsable($user, $promotion);

        if (Deposit::query()->where('user_id', $user->id)->where('promotion_id', $promotion->id)->where('status', DepositStatus::Pending)->where('expires_at', '>', now())->exists()) {
            throw new BonusRejected('coupon_reserved');
        }

        if ($depositCents !== null && $depositCents < $promotion->min_deposit_cents) {
            throw new BonusRejected('deposit_below_minimum', __('Mínimo de :amount.', ['amount' => Money::format($promotion->min_deposit_cents)]));
        }

        return $promotion;
    }

    /**
     * Volume a deposit with this bonus has to trade before the bonus is free.
     */
    public static function requiredTurnover(int $depositCents, int $bonusCents): int
    {
        return (int) config('platform.bonus.rollover_multiplier') * ($depositCents + $bonusCents);
    }

    /**
     * Credit the bonus of a deposit's coupon. Called inside the transaction
     * that credits the deposit; a coupon that stopped being usable since the
     * charge was created is skipped, and the deposit is credited all the same.
     */
    public function grantFor(Deposit $deposit): ?BonusGrant
    {
        $promotion = $deposit->promotion;

        if ($promotion === null || BonusGrant::query()->where('deposit_id', $deposit->id)->exists()) {
            return null;
        }

        $user = $deposit->user;
        $bonusCents = $promotion->bonusFor($deposit->amount_cents);

        try {
            if ($promotion->isPersonal() && $promotion->user_id !== $user->id) {
                throw new BonusRejected('coupon_not_found');
            }

            $this->assertUsable($user, $promotion, requireRunning: false);
        } catch (BonusRejected $rejected) {
            $this->audit->record('bonus.skipped', $deposit, context: ['promotion_id' => $promotion->id, 'reason' => $rejected->reason]);

            return null;
        }

        if ($bonusCents <= 0 || $deposit->amount_cents < $promotion->min_deposit_cents) {
            return null;
        }

        try {
            $grant = BonusGrant::query()->create([
                'promotion_id' => $promotion->id,
                'user_id' => $user->id,
                'wallet_id' => $deposit->wallet_id,
                'deposit_id' => $deposit->id,
                'deposit_cents' => $deposit->amount_cents,
                'bonus_cents' => $bonusCents,
                'balance_cents' => $bonusCents,
                'required_turnover_cents' => self::requiredTurnover($deposit->amount_cents, $bonusCents),
                'turnover_cents' => 0,
                'status' => BonusGrant::STATUS_ACTIVE,
                'activated_at' => now(),
            ]);
        } catch (UniqueConstraintViolationException) {
            $this->audit->record('bonus.skipped', $deposit, context: ['promotion_id' => $promotion->id, 'reason' => 'coupon_already_used']);

            return null;
        }

        $this->ledger->post(
            wallet: $deposit->wallet,
            type: LedgerEntryType::BonusCredit,
            availableDeltaCents: $bonusCents,
            reservedDeltaCents: 0,
            idempotencyKey: "deposit:{$deposit->id}:bonus",
            reference: $grant,
            reason: "Bônus do cupom {$promotion->code}",
        );

        $this->audit->record('bonus.granted', $grant, context: ['deposit_id' => $deposit->id, 'bonus_cents' => $bonusCents, 'required_turnover_cents' => $grant->required_turnover_cents]);

        return $grant;
    }

    /**
     * The client's bonuses in progress, oldest first.
     *
     * @return Collection<int, BonusGrant>
     */
    public function activeGrants(User $user): Collection
    {
        return BonusGrant::query()->with('promotion')->where('user_id', $user->id)->where('status', BonusGrant::STATUS_ACTIVE)->orderBy('activated_at')->orderBy('id')->get();
    }

    /**
     * Bonus money free in a wallet: part of its available balance that cannot
     * be withdrawn nor spent outside trading.
     */
    public function lockedCents(Wallet $wallet): int
    {
        return (int) BonusGrant::query()->where('wallet_id', $wallet->id)->where('status', BonusGrant::STATUS_ACTIVE)->sum('balance_cents');
    }

    /**
     * Real money free in a wallet: what may be withdrawn or pay a fee.
     */
    public function realAvailableCents(Wallet $wallet): int
    {
        return max(0, $wallet->balance()->availableCents - $this->lockedCents($wallet));
    }

    /**
     * Take the part of a new trade's stake that real money cannot cover from
     * the bonuses, oldest first. Runs inside the transaction that opens the
     * trade, with the wallet locked and before the stake is reserved.
     */
    public function allocateStake(TradingPosition $position, Wallet $wallet): void
    {
        $grants = BonusGrant::query()->where('wallet_id', $wallet->id)->where('status', BonusGrant::STATUS_ACTIVE)->orderBy('activated_at')->orderBy('id')->lockForUpdate()->get();

        if ($grants->isEmpty()) {
            return;
        }

        $bonusFree = (int) $grants->sum('balance_cents');
        $realFree = max(0, $wallet->balance()->availableCents - $bonusFree);
        $fromBonus = max(0, $position->stake_cents - $realFree);

        foreach ($grants as $grant) {
            if ($fromBonus === 0) {
                break;
            }

            $taken = min($grant->balance_cents, $fromBonus);

            if ($taken <= 0) {
                continue;
            }

            $grant->update(['balance_cents' => $grant->balance_cents - $taken]);
            PositionBonusAllocation::query()->create(['position_id' => $position->id, 'bonus_grant_id' => $grant->id, 'stake_cents' => $taken]);
            $fromBonus -= $taken;
        }
    }

    /**
     * Give each bonus back its share of a settled trade, count the trade's
     * volume and close the bonuses that are done. Runs inside the settlement
     * transaction, after the settlement was posted to the wallet (which keeps
     * the wallet locked).
     */
    public function settle(TradingPosition $position): void
    {
        $allocations = PositionBonusAllocation::query()->where('position_id', $position->id)->whereNull('settled_at')->get();

        foreach ($allocations as $allocation) {
            $grant = BonusGrant::query()->whereKey($allocation->bonus_grant_id)->lockForUpdate()->firstOrFail();
            $share = match ($position->result) {
                TradeResult::Won => $allocation->stake_cents + intdiv($allocation->stake_cents * $position->payout_rate_bps, 10_000),
                TradeResult::Lost => 0,
                default => $allocation->stake_cents,
            };

            $allocation->update(['returned_cents' => $share, 'settled_at' => now()]);

            if ($share === 0) {
                continue;
            }

            if ($grant->status === BonusGrant::STATUS_ACTIVE) {
                $grant->update(['balance_cents' => $grant->balance_cents + $share]);
            } else {
                $this->takeBack($grant, $share, "position:{$position->id}:bonus:{$grant->id}:forfeit", 'Retorno de operação feita com bônus encerrado');
            }
        }

        $grants = BonusGrant::query()->where('wallet_id', $position->wallet_id)->where('status', BonusGrant::STATUS_ACTIVE)->orderBy('activated_at')->orderBy('id')->lockForUpdate()->get();

        if (in_array($position->result, [TradeResult::Won, TradeResult::Lost], true)) {
            $remaining = $position->stake_cents;

            foreach ($grants as $grant) {
                if ($remaining === 0 || $grant->activated_at->greaterThan($position->opened_at)) {
                    continue;
                }

                $counted = min($remaining, max(0, $grant->required_turnover_cents - $grant->turnover_cents));

                if ($counted > 0) {
                    $grant->update(['turnover_cents' => $grant->turnover_cents + $counted]);
                    $remaining -= $counted;
                }
            }
        }

        foreach ($grants as $grant) {
            $this->closeIfDone($grant);
        }
    }

    /**
     * Give up a bonus in progress: its balance is taken back, and so will be
     * whatever comes back from trades still open with its money.
     *
     * @throws BonusRejected
     */
    public function cancel(User $user, BonusGrant $grant): BonusGrant
    {
        if ($grant->user_id !== $user->id) {
            throw new BonusRejected('not_active');
        }

        return DB::transaction(function () use ($grant, $user): BonusGrant {
            Wallet::query()->whereKey($grant->wallet_id)->lockForUpdate()->firstOrFail();
            $locked = BonusGrant::query()->whereKey($grant->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== BonusGrant::STATUS_ACTIVE) {
                throw new BonusRejected('not_active');
            }

            $this->forfeit($locked, BonusGrant::STATUS_CANCELED, $user->id, 'Bônus cancelado pelo cliente');

            return $locked->refresh();
        });
    }

    /**
     * A refunded or charged-back deposit takes its bonus with it. Runs inside
     * the deposit's transaction, with the wallet locked.
     */
    public function reverseFor(Deposit $deposit): void
    {
        $grant = BonusGrant::query()->where('deposit_id', $deposit->id)->where('status', BonusGrant::STATUS_ACTIVE)->lockForUpdate()->first();

        if ($grant !== null) {
            $this->forfeit($grant, BonusGrant::STATUS_REVERSED, null, 'Depósito do bônus estornado');
        }
    }

    /**
     * Whether some trade still open holds money of this bonus.
     */
    public function hasOpenTrades(BonusGrant $grant): bool
    {
        return $grant->allocations()->whereNull('settled_at')->exists();
    }

    /**
     * Complete a bonus whose volume was reached, or close one with no money
     * left, once no open trade holds its money.
     */
    private function closeIfDone(BonusGrant $grant): void
    {
        if ($grant->status !== BonusGrant::STATUS_ACTIVE || $this->hasOpenTrades($grant)) {
            return;
        }

        if ($grant->turnover_cents >= $grant->required_turnover_cents) {
            $converted = min($grant->balance_cents, $grant->bonus_cents);
            $excess = $grant->balance_cents - $converted;

            if ($excess > 0) {
                $this->takeBack($grant, $excess, "bonus:{$grant->id}:excess", 'Saldo de bônus acima do valor do bônus');
            }

            $grant->update(['balance_cents' => 0, 'converted_cents' => $converted, 'status' => BonusGrant::STATUS_COMPLETED, 'ended_at' => now()]);
            $this->audit->record('bonus.completed', $grant, context: ['converted_cents' => $converted, 'excess_cents' => $excess]);

            return;
        }

        if ($grant->balance_cents === 0) {
            $grant->update(['status' => BonusGrant::STATUS_EXHAUSTED, 'ended_at' => now()]);
            $this->audit->record('bonus.exhausted', $grant);
        }
    }

    private function forfeit(BonusGrant $grant, string $status, ?int $actorId, string $reason): void
    {
        $takenBack = $this->takeBack($grant, $grant->balance_cents, "bonus:{$grant->id}:forfeit", $reason, $actorId);

        $grant->update(['balance_cents' => 0, 'status' => $status, 'ended_at' => now()]);
        $this->audit->record("bonus.{$status}", $grant, $actorId, ['taken_back_cents' => $takenBack]);
    }

    /**
     * Remove bonus money from the wallet, never more than is available.
     */
    private function takeBack(BonusGrant $grant, int $cents, string $idempotencyKey, string $reason, ?int $actorId = null): int
    {
        $wallet = $grant->wallet;
        $takenBack = min($cents, $wallet->balance()->availableCents);

        if ($takenBack > 0) {
            $this->ledger->post(
                wallet: $wallet,
                type: LedgerEntryType::BonusForfeit,
                availableDeltaCents: -$takenBack,
                reservedDeltaCents: 0,
                idempotencyKey: $idempotencyKey,
                reference: $grant,
                actorId: $actorId,
                reason: $reason,
            );
        }

        return $takenBack;
    }

    /**
     * @throws BonusRejected
     */
    private function assertUsable(User $user, Promotion $promotion, bool $requireRunning = true): void
    {
        if ($requireRunning && ! $promotion->isRunning()) {
            throw new BonusRejected($promotion->ends_at !== null && $promotion->ends_at->isPast() ? 'coupon_expired' : 'coupon_unavailable');
        }

        if ($promotion->grants()->where('user_id', $user->id)->exists()) {
            throw new BonusRejected('coupon_already_used');
        }

        if ($promotion->max_redemptions !== null && $promotion->grants()->count() >= $promotion->max_redemptions) {
            throw new BonusRejected('coupon_exhausted');
        }
    }
}
