<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\PromotionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A deposit bonus coupon. The bonus is a percentage of the deposit, capped,
 * and stays locked against withdrawal until the client trades a volume of
 * rollover_multiplier times the deposit plus the bonus; see
 * App\Domain\Promotions\BonusService.
 *
 * A coupon with user_id is personal: only that client can use it. Its tier
 * names the loyalty level that issued it (see config platform.bonus.levels).
 */
#[Fillable([
    'user_id', 'tier', 'code', 'title', 'description', 'bonus_bps', 'max_bonus_cents', 'min_deposit_cents',
    'rollover_multiplier', 'starts_at', 'ends_at', 'max_redemptions', 'is_public', 'is_active', 'created_by',
])]
class Promotion extends Model
{
    /** @use HasFactory<PromotionFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'user_id' => 'integer',
            'bonus_bps' => 'integer',
            'max_bonus_cents' => 'integer',
            'min_deposit_cents' => 'integer',
            'rollover_multiplier' => 'integer',
            'starts_at' => 'immutable_datetime',
            'ends_at' => 'immutable_datetime',
            'max_redemptions' => 'integer',
            'is_public' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    /**
     * The client a personal coupon belongs to.
     *
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function isPersonal(): bool
    {
        return $this->user_id !== null;
    }

    /**
     * @return HasMany<BonusGrant, $this>
     */
    public function grants(): HasMany
    {
        return $this->hasMany(BonusGrant::class);
    }

    /**
     * @return HasMany<Deposit, $this>
     */
    public function deposits(): HasMany
    {
        return $this->hasMany(Deposit::class);
    }

    public function isRunning(?CarbonImmutable $now = null): bool
    {
        $now ??= CarbonImmutable::now();

        return $this->is_active
            && ($this->starts_at === null || $this->starts_at->lessThanOrEqualTo($now))
            && ($this->ends_at === null || $this->ends_at->greaterThan($now));
    }

    public function bonusFor(int $depositCents): int
    {
        return min($this->max_bonus_cents, intdiv($depositCents * $this->bonus_bps, 10_000));
    }

    public static function normalizeCode(string $code): string
    {
        return mb_strtoupper(preg_replace('/\s+/', '', $code) ?? '');
    }
}
