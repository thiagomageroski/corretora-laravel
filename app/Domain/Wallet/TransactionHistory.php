<?php

namespace App\Domain\Wallet;

use App\Enums\Environment;
use App\Enums\LedgerEntryType;
use App\Http\Resources\DepositResource;
use App\Http\Resources\WithdrawalResource;
use App\Models\Deposit;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use App\Models\Withdrawal;
use Carbon\CarbonInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;

/**
 * The money that came into and went out of one of a user's balances: deposits,
 * withdrawals, bonuses, tournaments and adjustments, in a single list.
 *
 * A deposit or withdrawal appears once, with its current status, so its own
 * ledger entries are left out. Trades are left out too: they have their own
 * history.
 */
class TransactionHistory
{
    public const PER_PAGE = 20;

    public const DEPOSITS = 'depositos';

    public const WITHDRAWALS = 'saques';

    public const PROMOTIONS = 'promocoes';

    public const FILTERS = [self::DEPOSITS, self::WITHDRAWALS, self::PROMOTIONS];

    private const PROMOTION_ENTRIES = [
        LedgerEntryType::BonusCredit, LedgerEntryType::BonusForfeit,
        LedgerEntryType::TournamentFee, LedgerEntryType::TournamentRefund, LedgerEntryType::TournamentPrize,
    ];

    /** Shown only on the full list, so the balance can still be explained. */
    private const OTHER_ENTRIES = [LedgerEntryType::DemoGrant, LedgerEntryType::DemoReset, LedgerEntryType::AdminAdjustment];

    /**
     * Newest first, from one moment up to, but not including, another. Each item has its kind and, under the same name, its data.
     *
     * @return LengthAwarePaginator<int, array<string, mixed>>
     */
    public function paginate(User $user, Wallet $wallet, ?string $filter = null, ?CarbonInterface $from = null, ?CarbonInterface $until = null): LengthAwarePaginator
    {
        $page = $this->index($user, $wallet, $filter, $from, $until)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->orderBy('kind')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return $page->setCollection($this->load($page->getCollection()));
    }

    /**
     * The kind, id and date of everything on the list, so that three tables
     * can be sorted and paginated as one.
     */
    private function index(User $user, Wallet $wallet, ?string $filter, ?CarbonInterface $from, ?CarbonInterface $until): Builder
    {
        $isReal = $wallet->account->environment === Environment::Real;
        $sources = [];

        // PIX only exists on the real account; on the demo these filters match nothing.
        if ($filter === self::DEPOSITS || ($filter === null && $isReal)) {
            $sources[] = $user->deposits()->where('wallet_id', $wallet->id)->toBase()->selectRaw("'deposit' as kind, id, created_at");
        }

        if ($filter === self::WITHDRAWALS || ($filter === null && $isReal)) {
            $sources[] = $user->withdrawals()->where('wallet_id', $wallet->id)->toBase()->selectRaw("'withdrawal' as kind, id, created_at");
        }

        if ($filter === null || $filter === self::PROMOTIONS) {
            $types = $filter === null ? [...self::PROMOTION_ENTRIES, ...self::OTHER_ENTRIES] : self::PROMOTION_ENTRIES;
            $sources[] = $wallet->transactions()->whereIn('type', $types)->toBase()->selectRaw("'entry' as kind, id, created_at");
        }

        foreach ($sources as $source) {
            $source->when($from, fn (Builder $query) => $query->where('created_at', '>=', $from))
                ->when($until, fn (Builder $query) => $query->where('created_at', '<', $until));
        }

        $index = array_shift($sources);

        foreach ($sources as $source) {
            $index->unionAll($source);
        }

        return $index;
    }

    /**
     * @param  Collection<int, object{kind: string, id: int}>  $rows
     * @return Collection<int, array<string, mixed>>
     */
    private function load(Collection $rows): Collection
    {
        $ids = $rows->groupBy('kind')->map(fn (Collection $group): array => $group->pluck('id')->all());

        $deposits = Deposit::query()->with('promotion')->findMany($ids->get('deposit', []))->keyBy('id');
        $withdrawals = Withdrawal::query()->findMany($ids->get('withdrawal', []))->keyBy('id');
        $entries = WalletTransaction::query()->findMany($ids->get('entry', []))->keyBy('id');

        return $rows->map(fn (object $row): array => [
            'kind' => $row->kind,
            $row->kind => match ($row->kind) {
                'deposit' => DepositResource::make($deposits[$row->id])->resolve(),
                'withdrawal' => WithdrawalResource::make($withdrawals[$row->id])->resolve(),
                'entry' => $this->entry($entries[$row->id]),
            },
        ]);
    }

    /**
     * @return array{id: int, type: string, amount_cents: int, reason: string|null, created_at: string|null}
     */
    private function entry(WalletTransaction $entry): array
    {
        return [
            'id' => $entry->id,
            'type' => $entry->type->value,
            'amount_cents' => $entry->available_delta_cents,
            'reason' => $entry->reason,
            'created_at' => $entry->created_at?->toIso8601ZuluString(),
        ];
    }
}
