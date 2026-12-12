<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The part of a trade's stake paid with one bonus, and what went back to that
 * bonus when the trade settled.
 */
#[Fillable(['position_id', 'bonus_grant_id', 'stake_cents', 'returned_cents', 'settled_at'])]
class PositionBonusAllocation extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'stake_cents' => 'integer',
            'returned_cents' => 'integer',
            'settled_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return BelongsTo<TradingPosition, $this>
     */
    public function position(): BelongsTo
    {
        return $this->belongsTo(TradingPosition::class, 'position_id');
    }

    /**
     * @return BelongsTo<BonusGrant, $this>
     */
    public function grant(): BelongsTo
    {
        return $this->belongsTo(BonusGrant::class, 'bonus_grant_id');
    }
}
