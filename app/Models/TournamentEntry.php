<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One user's place in a tournament. Real trades opened from its creation on count.
 */
#[Fillable(['tournament_id', 'user_id', 'fee_cents', 'final_profit_cents', 'final_rank', 'prize_cents', 'refunded_at'])]
class TournamentEntry extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'fee_cents' => 'integer',
            'final_profit_cents' => 'integer',
            'final_rank' => 'integer',
            'prize_cents' => 'integer',
            'refunded_at' => 'immutable_datetime',
        ];
    }

    /**
     * @return BelongsTo<Tournament, $this>
     */
    public function tournament(): BelongsTo
    {
        return $this->belongsTo(Tournament::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
