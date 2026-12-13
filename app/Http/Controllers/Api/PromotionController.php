<?php

namespace App\Http\Controllers\Api;

use App\Domain\Promotions\BonusService;
use App\Domain\Promotions\LoyaltyCoupons;
use App\Enums\DepositStatus;
use App\Http\Controllers\Controller;
use App\Models\BonusGrant;
use App\Models\Deposit;
use App\Models\Promotion;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Deposit bonuses for the side panel: the client's coupons (personal ones
 * from the loyalty levels and the public ones), the bonuses in progress with
 * their balance and volume, the history, checking a code at deposit time and
 * giving up a bonus. The levels themselves are never shown: a coupon simply
 * appears when the client earns it.
 */
class PromotionController extends Controller
{
    private const HISTORY_LIMIT = 30;

    public function index(Request $request, BonusService $bonuses, LoyaltyCoupons $loyalty): JsonResponse
    {
        $user = $request->user();
        $loyalty->issueEarned($user);

        $usedIds = self::usedIds($user);
        $reservedIds = self::reservedIds($user);

        $coupons = self::usableCoupons($user, $usedIds)
            ->sortBy([fn (Promotion $a, Promotion $b): int => (int) $b->isPersonal() <=> (int) $a->isPersonal(), fn (Promotion $a, Promotion $b): int => $b->bonus_bps <=> $a->bonus_bps])
            ->map(fn (Promotion $promotion): array => [...$this->presentCoupon($promotion), 'reserved' => in_array($promotion->id, $reservedIds, true)])
            ->values();

        $expired = Promotion::query()
            ->where('user_id', $user->id)
            ->whereNotIn('id', $usedIds)
            ->where('ends_at', '<=', now())
            ->latest('ends_at')
            ->limit(self::HISTORY_LIMIT)
            ->get()
            ->map(fn (Promotion $promotion): array => $this->presentCoupon($promotion));

        $grants = BonusGrant::query()->with('promotion')->where('user_id', $user->id)->latest('id')->limit(self::HISTORY_LIMIT)->get();
        $realWallet = $user->findRealWallet();

        return response()->json([
            'coupons' => $coupons,
            'active' => $grants->where('status', BonusGrant::STATUS_ACTIVE)->sortBy('id')->values()->map(fn (BonusGrant $grant): array => $this->presentGrant($grant, $bonuses)),
            'history' => $grants->where('status', '!=', BonusGrant::STATUS_ACTIVE)->values()->map(fn (BonusGrant $grant): array => $this->presentGrant($grant, $bonuses)),
            'expired' => $expired,
            'locked_cents' => $realWallet === null ? 0 : $bonuses->lockedCents($realWallet),
            'real_available_cents' => $realWallet === null ? 0 : $bonuses->realAvailableCents($realWallet),
            'rollover_multiplier' => (int) config('platform.bonus.rollover_multiplier'),
            'real_account' => $realWallet !== null,
        ]);
    }

    /**
     * How many coupons are waiting to be used, for the dot on the rail.
     */
    public function waiting(Request $request): JsonResponse
    {
        return response()->json(['count' => self::waitingFor($request->user())]);
    }

    /**
     * Hand out the coupons the client has earned, then count the ones they can
     * still use (a coupon held by a PIX awaiting payment does not count).
     */
    public static function waitingFor(User $user): int
    {
        app(LoyaltyCoupons::class)->issueEarned($user);

        $reservedIds = self::reservedIds($user);

        return self::usableCoupons($user, self::usedIds($user))
            ->reject(fn (Promotion $promotion): bool => in_array($promotion->id, $reservedIds, true))
            ->count();
    }

    /**
     * Check a code at deposit time, and what it would add to this amount.
     */
    public function check(Request $request, BonusService $bonuses): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:32'],
            'amount_cents' => ['nullable', 'integer', 'min:1'],
        ]);
        $amount = isset($validated['amount_cents']) ? (int) $validated['amount_cents'] : null;
        $promotion = $bonuses->couponFor($request->user(), $validated['code'], $amount);
        $bonus = $amount === null ? null : $promotion->bonusFor($amount);

        return response()->json([
            ...$this->presentCoupon($promotion),
            'bonus_cents' => $bonus,
            'required_turnover_cents' => $bonus === null ? null : BonusService::requiredTurnover($amount, $bonus),
        ]);
    }

    public function cancel(Request $request, BonusGrant $grant, BonusService $bonuses): JsonResponse
    {
        abort_unless($grant->user_id === $request->user()->id, 404);

        $bonuses->cancel($request->user(), $grant);

        return response()->json(['status' => BonusGrant::STATUS_CANCELED]);
    }

    /**
     * Running coupons the client can see (public ones and their own) and has
     * not used yet, without those that reached their limit of uses.
     *
     * @param  list<int>  $usedIds
     * @return Collection<int, Promotion>
     */
    private static function usableCoupons(User $user, array $usedIds): Collection
    {
        return Promotion::query()
            ->where(fn (Builder $query) => $query
                ->where(fn (Builder $public) => $public->whereNull('user_id')->where('is_public', true))
                ->orWhere('user_id', $user->id))
            ->where('is_active', true)
            ->where(fn (Builder $query) => $query->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn (Builder $query) => $query->whereNull('ends_at')->orWhere('ends_at', '>', now()))
            ->whereNotIn('id', $usedIds)
            ->withCount('grants')
            ->get()
            ->reject(fn (Promotion $promotion): bool => $promotion->max_redemptions !== null && $promotion->grants_count >= $promotion->max_redemptions)
            ->values();
    }

    /**
     * @return list<int>
     */
    private static function usedIds(User $user): array
    {
        return BonusGrant::query()->where('user_id', $user->id)->pluck('promotion_id')->all();
    }

    /**
     * Coupons held by a PIX that is still awaiting payment.
     *
     * @return list<int>
     */
    private static function reservedIds(User $user): array
    {
        return Deposit::query()->where('user_id', $user->id)->whereNotNull('promotion_id')->where('status', DepositStatus::Pending)->where('expires_at', '>', now())->pluck('promotion_id')->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function presentCoupon(Promotion $promotion): array
    {
        return [
            'code' => $promotion->code,
            'title' => $promotion->title,
            'description' => $promotion->description,
            'bonus_bps' => $promotion->bonus_bps,
            'max_bonus_cents' => $promotion->max_bonus_cents,
            // Coupons issued before the platform minimum went up still show the deposit that is accepted.
            'min_deposit_cents' => max($promotion->min_deposit_cents, (int) config('platform.real.min_deposit_cents')),
            'rollover_multiplier' => (int) config('platform.bonus.rollover_multiplier'),
            'starts_at' => $promotion->starts_at?->toIso8601ZuluString(),
            'ends_at' => $promotion->ends_at?->toIso8601ZuluString(),
            'personal' => $promotion->isPersonal(),
            'tier' => $promotion->tier,
            'level' => $promotion->tier === null ? null : config("platform.bonus.levels.{$promotion->tier}.name"),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function presentGrant(BonusGrant $grant, BonusService $bonuses): array
    {
        return [
            'id' => $grant->id,
            'code' => $grant->promotion->code,
            'title' => $grant->promotion->title,
            'deposit_cents' => $grant->deposit_cents,
            'bonus_cents' => $grant->bonus_cents,
            'balance_cents' => $grant->balance_cents,
            'required_turnover_cents' => $grant->required_turnover_cents,
            'turnover_cents' => min($grant->turnover_cents, $grant->required_turnover_cents),
            'converted_cents' => $grant->converted_cents,
            'has_open_trades' => $grant->status === BonusGrant::STATUS_ACTIVE && $bonuses->hasOpenTrades($grant),
            'status' => $grant->status,
            'activated_at' => $grant->activated_at->toIso8601ZuluString(),
            'ended_at' => $grant->ended_at?->toIso8601ZuluString(),
        ];
    }
}
