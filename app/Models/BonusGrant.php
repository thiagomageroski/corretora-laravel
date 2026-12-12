<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A bonus credited with a coupon, with a balance of its own: balance_cents is
 * the bonus money still free in the wallet (not in open trades), which cannot
 * be withdrawn. Once turnover_cents reaches required_turnover_cents and no
 * trade holds its money, up to bonus_cents of the balance becomes real money.
 */
#[Fillable(['promotion_id', 'user_id', 'wallet_id', 'deposit_id', 'deposit_cents', 'bonus_cents', 'balance_cents', 'required_turnover_cents', 'turnover_cents', 'converted_cents', 'status', 'activated_at', 'ended_at'])]
class BonusGrant extends Model
{
    /** Counting volume; the bonus amount cannot be withdrawn yet. */
    public const STATUS_ACTIVE = 'active';

    /** Volume reached: up to the bonus amount became real money. */
    public const STATUS_COMPLETED = 'completed';

    /** Given up by the client; the unused bonus was taken back. */
    public const STATUS_CANCELED = 'canceled';

    /** The balance ran out before the volume was reached. */
    public const STATUS_EXHAUSTED = 'exhausted';

    /** Its deposit was refunded or charged back. */
    public const STATUS_REVERSED = 'reversed';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'deposit_cents' => 'integer',
            'bonus_cents' => 'integer',
            'balance_cents' => 'integer',
            'required_turnover_cents' => 'integer',
            'turnover_cents' => 'integer',
            'converted_cents' => 'integer',
            'activated_at' => 'immutable_datetime',
            'ended_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return BelongsTo<Promotion, $this>
     */
    public function promotion(): BelongsTo
    {
        return $this->belongsTo(Promotion::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Wallet, $this>
     */
    public function wallet(): BelongsTo
    {
        return $this->belongsTo(Wallet::class);
    }

    /**
     * @return BelongsTo<Deposit, $this>
     */
    public function deposit(): BelongsTo
    {
        return $this->belongsTo(Deposit::class);
    }

    /**
     * @return HasMany<PositionBonusAllocation, $this>
     */
    public function allocations(): HasMany
    {
        return $this->hasMany(PositionBonusAllocation::class);
    }
}
