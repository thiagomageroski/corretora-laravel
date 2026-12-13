<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\TournamentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A trading contest on the real account. Entrants keep trading as usual; when
 * the tournament ends they are ranked by the net result of the real trades made
 * after entering, and the prize pool, funded by the platform, is paid into the
 * winners' real wallets.
 */
#[Fillable([
    'title', 'description', 'starts_at', 'ends_at', 'entry_fee_cents', 'min_balance_cents', 'prize_pool_cents', 'prize_distribution_bps', 'max_participants', 'finalized_at',
    'canceled_at', 'cancel_reason', 'created_by',
])]
class Tournament extends Model
{
    /** @use HasFactory<TournamentFactory> */
    use HasFactory;

    public const STATUS_UPCOMING = 'upcoming';

    public const STATUS_RUNNING = 'running';

    /** Ended, waiting for its last positions to settle before the ranking is final. */
    public const STATUS_CLOSING = 'closing';

    public const STATUS_FINISHED = 'finished';

    public const STATUS_CANCELED = 'canceled';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starts_at' => 'immutable_datetime',
            'ends_at' => 'immutable_datetime',
            'finalized_at' => 'immutable_datetime',
            'canceled_at' => 'immutable_datetime',
            'entry_fee_cents' => 'integer',
            'min_balance_cents' => 'integer',
            'prize_pool_cents' => 'integer',
            'prize_distribution_bps' => 'array',
            'max_participants' => 'integer',
        ];
    }

    /**
     * @return HasMany<TournamentEntry, $this>
     */
    public function entries(): HasMany
    {
        return $this->hasMany(TournamentEntry::class);
    }

    public function status(?CarbonImmutable $now = null): string
    {
        $now ??= CarbonImmutable::now();

        return match (true) {
            $this->canceled_at !== null => self::STATUS_CANCELED,
            $this->finalized_at !== null => self::STATUS_FINISHED,
            $now->lessThan($this->starts_at) => self::STATUS_UPCOMING,
            $now->lessThan($this->ends_at) => self::STATUS_RUNNING,
            default => self::STATUS_CLOSING,
        };
    }

    /**
     * Registration stays open until the end, like the platforms this follows:
     * a late entrant simply has less time to trade.
     */
    public function acceptsEntries(?CarbonImmutable $now = null): bool
    {
        return in_array($this->status($now), [self::STATUS_UPCOMING, self::STATUS_RUNNING], true);
    }

    /**
     * Prize of each final position, in cents, from the first place down.
     *
     * @return list<int>
     */
    public function prizes(): array
    {
        return array_map(fn (int $bps): int => intdiv($this->prize_pool_cents * $bps, 10_000), array_values($this->prize_distribution_bps ?? []));
    }

    /**
     * Tournaments still on the calendar or under way, then the latest finished.
     *
     * @param  Builder<Tournament>  $query
     */
    #[Scope]
    protected function visible(Builder $query): void
    {
        $query->where(fn (Builder $inner) => $inner->whereNull('canceled_at')->orWhere('canceled_at', '>=', now()->subDays(7)));
    }
}
