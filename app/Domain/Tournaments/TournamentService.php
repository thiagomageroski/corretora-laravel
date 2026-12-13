<?php

namespace App\Domain\Tournaments;

use App\Domain\Audit\AuditLogger;
use App\Domain\Promotions\BonusService;
use App\Domain\Wallet\InsufficientFunds;
use App\Domain\Wallet\LedgerService;
use App\Domain\Wallet\RealAccountManager;
use App\Enums\Environment;
use App\Enums\LedgerEntryType;
use App\Enums\TradeResult;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TradingPosition;
use App\Models\User;
use App\Models\Wallet;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Entering, ranking, closing and canceling tournaments.
 *
 * There is no tournament balance: an entrant keeps trading on the real account
 * and every real trade opened after entering, while the tournament runs, counts
 * towards the ranking by its net result. The entry fee leaves the real wallet on
 * entry; prizes are paid into it when the tournament is finalized. Only entries
 * that traded at least once can win a prize, so nobody is paid for doing nothing.
 */
class TournamentService
{
    public function __construct(
        private LedgerService $ledger,
        private AuditLogger $audit,
        private BonusService $bonuses,
    ) {}

    /**
     * @throws TournamentRejected
     */
    public function join(User $user, Tournament $tournament): TournamentEntry
    {
        $existing = $this->entryOf($user, $tournament);

        if ($existing !== null) {
            return $existing;
        }

        if (! $tournament->acceptsEntries()) {
            throw new TournamentRejected('registration_closed');
        }

        $realWallet = $this->realWalletFor($user);

        try {
            return DB::transaction(function () use ($user, $tournament, $realWallet): TournamentEntry {
                $locked = Tournament::query()->whereKey($tournament->id)->lockForUpdate()->firstOrFail();

                if (! $locked->acceptsEntries()) {
                    throw new TournamentRejected('registration_closed');
                }

                if ($locked->max_participants !== null && $locked->entries()->count() >= $locked->max_participants) {
                    throw new TournamentRejected('tournament_full');
                }

                $entry = TournamentEntry::query()->create([
                    'tournament_id' => $locked->id,
                    'user_id' => $user->id,
                    'fee_cents' => $locked->entry_fee_cents,
                ]);

                // Both the minimum balance and the fee count real money only, never bonus money.
                Wallet::query()->whereKey($realWallet->id)->lockForUpdate()->firstOrFail();
                $realAvailable = $this->bonuses->realAvailableCents($realWallet);

                if ($realAvailable < $locked->min_balance_cents) {
                    throw new TournamentRejected('below_min_balance');
                }

                if ($locked->entry_fee_cents > 0) {
                    if ($realAvailable < $locked->entry_fee_cents) {
                        throw new TournamentRejected('insufficient_funds');
                    }

                    $this->ledger->post(
                        wallet: $realWallet,
                        type: LedgerEntryType::TournamentFee,
                        availableDeltaCents: -$locked->entry_fee_cents,
                        reservedDeltaCents: 0,
                        idempotencyKey: "tournament-entry:{$entry->id}:fee",
                        reference: $entry,
                        actorId: $user->id,
                        reason: "Inscrição no torneio {$locked->title}",
                    );
                }

                $this->audit->record('tournament.joined', $entry, $user->id, ['tournament_id' => $locked->id, 'fee_cents' => $locked->entry_fee_cents]);

                return $entry;
            });
        } catch (InsufficientFunds) {
            throw new TournamentRejected('insufficient_funds');
        } catch (UniqueConstraintViolationException) {
            return $this->entryOf($user, $tournament) ?? throw new TournamentRejected('registration_closed');
        }
    }

    /**
     * Real money free in the user's real account, the balance a tournament's
     * minimum is checked against. Bonus money does not count.
     */
    public function realBalanceOf(User $user): int
    {
        $wallet = $user->findRealWallet();

        return $wallet === null ? 0 : $this->bonuses->realAvailableCents($wallet);
    }

    public function entryOf(User $user, Tournament $tournament): ?TournamentEntry
    {
        return TournamentEntry::query()->where('tournament_id', $tournament->id)->where('user_id', $user->id)->first();
    }

    /**
     * Entries ranked by the net result of their real trades, with how many
     * each made. A finalized tournament keeps the ranking it was paid by.
     *
     * @return Collection<int, TournamentEntry>
     */
    public function standings(Tournament $tournament, ?int $limit = null): Collection
    {
        if ($tournament->finalized_at !== null) {
            return $tournament->entries()->with('user')->orderBy('final_rank')->when($limit, fn ($query, int $take) => $query->limit($take))->get()
                ->each(function (TournamentEntry $entry): void {
                    $entry->setAttribute('profit_cents', (int) $entry->final_profit_cents);
                    $entry->setAttribute('trades', null);
                });
        }

        $entries = $this->rankedQuery($tournament)->with('user')->get();

        return ($limit === null ? $entries : $entries->take($limit))->values();
    }

    /**
     * Close tournaments whose time is up and whose positions all settled.
     *
     * @return int How many were finalized.
     */
    public function finalizeDue(): int
    {
        $finalized = 0;

        Tournament::query()
            ->whereNull('finalized_at')
            ->whereNull('canceled_at')
            ->where('ends_at', '<=', now())
            ->orderBy('ends_at')
            ->get()
            ->each(function (Tournament $tournament) use (&$finalized): void {
                if ($this->finalize($tournament)) {
                    $finalized++;
                }
            });

        return $finalized;
    }

    /**
     * Rank the entries and pay the prizes, once. Waits while a real trade that
     * counts for the tournament is still open.
     */
    public function finalize(Tournament $tournament): bool
    {
        if ($tournament->status() !== Tournament::STATUS_CLOSING) {
            return false;
        }

        $stillOpen = TradingPosition::query()
            ->open()
            ->inEnvironment(Environment::Real)
            ->whereIn('user_id', $tournament->entries()->select('user_id'))
            ->where('opened_at', '>=', $tournament->starts_at)
            ->where('opened_at', '<', $tournament->ends_at)
            ->exists();

        if ($stillOpen) {
            return false;
        }

        return DB::transaction(function () use ($tournament): bool {
            $locked = Tournament::query()->whereKey($tournament->id)->lockForUpdate()->firstOrFail();

            if ($locked->status() !== Tournament::STATUS_CLOSING) {
                return false;
            }

            $prizes = $locked->prizes();
            $paid = 0;

            foreach ($this->rankedQuery($locked)->with('user')->get()->values() as $index => $entry) {
                $prize = (int) $entry->getAttribute('trades') > 0 ? ($prizes[$paid] ?? 0) : 0;
                $paidTo = $prize > 0 ? $this->payPrize($locked, $entry, $prize) : 0;

                if ($prize > 0) {
                    $paid++;
                }

                $entry->update([
                    'final_profit_cents' => (int) $entry->getAttribute('profit_cents'),
                    'final_rank' => $index + 1,
                    'prize_cents' => $paidTo,
                ]);
            }

            $locked->update(['finalized_at' => now()]);
            $this->audit->record('tournament.finalized', $locked, context: ['prizes_paid' => $paid]);

            return true;
        });
    }

    /**
     * Cancel a tournament that has not been finalized and return every entry fee.
     *
     * @throws TournamentRejected
     */
    public function cancel(Tournament $tournament, int $actorId, string $reason): Tournament
    {
        return DB::transaction(function () use ($tournament, $actorId, $reason): Tournament {
            $locked = Tournament::query()->whereKey($tournament->id)->lockForUpdate()->firstOrFail();

            if ($locked->finalized_at !== null || $locked->canceled_at !== null) {
                throw new TournamentRejected('invalid_state');
            }

            $locked->update(['canceled_at' => now(), 'cancel_reason' => mb_substr($reason, 0, 250)]);

            $locked->entries()->with('user')->where('fee_cents', '>', 0)->whereNull('refunded_at')->get()
                ->each(function (TournamentEntry $entry) use ($locked, $actorId): void {
                    $realWallet = $entry->user->findRealWallet();

                    if ($realWallet === null) {
                        Log::critical('Tournament fee without a real wallet to refund', ['entry' => $entry->id]);

                        return;
                    }

                    $this->ledger->post(
                        wallet: $realWallet,
                        type: LedgerEntryType::TournamentRefund,
                        availableDeltaCents: $entry->fee_cents,
                        reservedDeltaCents: 0,
                        idempotencyKey: "tournament-entry:{$entry->id}:refund",
                        reference: $entry,
                        actorId: $actorId,
                        reason: "Torneio {$locked->title} cancelado",
                    );
                    $entry->update(['refunded_at' => now()]);
                });

            $this->audit->record('tournament.canceled', $locked, $actorId, ['reason' => $reason]);

            return $locked;
        });
    }

    /**
     * Entries with the net result and count of their settled real trades opened
     * after entering and while the tournament ran, best first; entries that
     * never traded come last. Ties go to whoever entered first.
     *
     * @return Builder<TournamentEntry>
     */
    private function rankedQuery(Tournament $tournament): Builder
    {
        $trades = fn (string $aggregate) => TradingPosition::query()
            ->selectRaw($aggregate)
            ->inEnvironment(Environment::Real)
            ->whereColumn('trading_positions.user_id', 'tournament_entries.user_id')
            ->whereColumn('trading_positions.opened_at', '>=', 'tournament_entries.created_at')
            ->where('trading_positions.opened_at', '>=', $tournament->starts_at)
            ->where('trading_positions.opened_at', '<', $tournament->ends_at)
            ->whereIn('trading_positions.result', [TradeResult::Won->value, TradeResult::Lost->value, TradeResult::Neutral->value]);

        return TournamentEntry::query()
            ->select('tournament_entries.*')
            ->selectSub($trades('COALESCE(SUM(returned_cents - stake_cents), 0)'), 'profit_cents')
            ->selectSub($trades('COUNT(*)'), 'trades')
            ->selectSub($trades('CASE WHEN COUNT(*) > 0 THEN 1 ELSE 0 END'), 'has_traded')
            ->where('tournament_id', $tournament->id)
            ->orderByDesc('has_traded')
            ->orderByDesc('profit_cents')
            ->orderBy('tournament_entries.id');
    }

    private function payPrize(Tournament $tournament, TournamentEntry $entry, int $prizeCents): int
    {
        $realWallet = $entry->user->findRealWallet();

        if ($realWallet === null) {
            Log::critical('Tournament prize without a real wallet', ['entry' => $entry->id, 'prize_cents' => $prizeCents]);

            return 0;
        }

        $this->ledger->post(
            wallet: $realWallet,
            type: LedgerEntryType::TournamentPrize,
            availableDeltaCents: $prizeCents,
            reservedDeltaCents: 0,
            idempotencyKey: "tournament-entry:{$entry->id}:prize",
            reference: $entry,
            reason: "Prêmio do torneio {$tournament->title}",
        );

        return $prizeCents;
    }

    /**
     * Tournaments are played on the real account, so entering needs an active
     * one and real-money trading switched on.
     *
     * @throws TournamentRejected
     */
    private function realWalletFor(User $user): Wallet
    {
        if (! config('platform.real_money_enabled')) {
            throw new TournamentRejected('real_money_disabled');
        }

        $wallet = $user->findRealWallet() ?? throw new TournamentRejected('real_account_missing');

        if ($wallet->account->status !== RealAccountManager::STATUS_ACTIVE) {
            throw new TournamentRejected('account_inactive');
        }

        return $wallet;
    }
}
