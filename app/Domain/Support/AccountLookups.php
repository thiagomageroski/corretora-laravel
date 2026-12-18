<?php

namespace App\Domain\Support;

use App\Domain\Market\MarketHours;
use App\Domain\Market\ProviderRegistry;
use App\Domain\Promotions\BonusService;
use App\Domain\Support\Data\LookupResult;
use App\Domain\Support\Data\SupportContext;
use App\Domain\Support\Data\ToolCall;
use App\Enums\DepositStatus;
use App\Enums\Environment;
use App\Enums\TradeResult;
use App\Enums\WithdrawalStatus;
use App\Models\Asset;
use App\Models\BonusGrant;
use App\Models\Deposit;
use App\Models\Tournament;
use App\Models\TradingPosition;
use App\Models\Withdrawal;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * The read-only lookups the support assistant may ask for. The client always
 * comes from the session (SupportContext): no argument of the model can name
 * one. Nothing here returns a name, document, e-mail, phone or PIX key.
 */
class AccountLookups
{
    private const MAX_ROWS = 10;

    private const DEFAULT_ROWS = 5;

    private const MAX_DAYS = 365;

    /** What each status means, so the model explains it instead of guessing. */
    private const DEPOSIT_STATUS = [
        'pending' => 'waiting for the PIX payment',
        'completed' => 'confirmed and credited',
        'review' => 'paid, held for review before any credit',
        'failed' => 'not completed',
        'expired' => 'the QR code expired without payment',
        'refunded' => 'refunded',
        'charged_back' => 'disputed',
    ];

    private const DEPOSIT_REVIEW = [
        'payer_mismatch' => 'paid from a CPF different from the account holder',
        'amount_mismatch' => 'amount paid differs from the amount charged',
        'currency_mismatch' => 'currency differs from the one charged',
    ];

    private const WITHDRAWAL_STATUS = [
        'requested' => 'under review, the client can still cancel it',
        'sending' => 'approved, being sent',
        'processing' => 'in transfer, waiting for the bank',
        'completed' => 'completed',
        'failed' => 'failed, amount returned to the balance',
        'rejected' => 'declined, amount returned to the balance',
        'canceled' => 'canceled, amount returned to the balance',
    ];

    public function __construct(
        private BonusService $bonuses,
        private ProviderRegistry $providers,
        private MarketHours $hours,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function definitions(): array
    {
        // Models often fill an optional argument with null, and the provider refuses the whole call if the schema does not allow it.
        $account = ['type' => ['string', 'null'], 'description' => 'current (default, the account on screen), demo or real.'];
        $days = ['type' => ['integer', 'null'], 'description' => 'Only the last N days. Leave out unless the customer gives a period.'];
        $limit = ['type' => ['integer', 'null'], 'description' => 'How many rows, 1 to '.self::MAX_ROWS.'.'];

        return [
            $this->tool('get_trades', 'The customer\'s own trades, newest first, with totals.', [
                'asset' => ['type' => ['string', 'null'], 'description' => 'Asset name or symbol, such as Bitcoin, BTC or EUR/USD.'],
                'days' => $days,
                'result' => ['type' => ['string', 'null'], 'description' => 'any (default), '.implode(', ', ['open', ...array_column(TradeResult::cases(), 'value')]).'. Leave out unless the customer asks for only one of them.'],
                'account' => $account,
                'limit' => $limit,
            ]),
            $this->tool('get_balance', 'The customer\'s balances in the demo and real accounts, and what can be withdrawn.'),
            $this->tool('get_deposits', 'The customer\'s PIX deposits and their status.', ['days' => $days, 'limit' => $limit]),
            $this->tool('get_withdrawals', 'The customer\'s PIX withdrawals and their status.', ['days' => $days, 'limit' => $limit]),
            $this->tool('get_bonuses', 'The customer\'s deposit bonuses in progress and the volume still missing.'),
            $this->tool('get_asset', 'Payout, trading hours and availability of an asset. No prices.', ['asset' => ['type' => 'string']], ['asset']),
            $this->tool('get_tournaments', 'Tournaments running or coming up: dates, fee, minimum balance and prizes.'),
        ];
    }

    public function run(ToolCall $call, SupportContext $context): LookupResult
    {
        return match ($call->name) {
            'get_trades' => $this->trades($call->arguments, $context),
            'get_balance' => $this->balance($context),
            'get_deposits' => $this->deposits($call->arguments, $context),
            'get_withdrawals' => $this->withdrawals($call->arguments, $context),
            'get_bonuses' => $this->bonusesOf($context),
            'get_asset' => $this->asset($call->arguments),
            'get_tournaments' => $this->tournaments($context),
            default => new LookupResult(['error' => 'Unknown lookup.']),
        };
    }

    /**
     * @param  array<string, mixed>  $arguments
     */
    private function trades(array $arguments, SupportContext $context): LookupResult
    {
        $environment = match ($arguments['account'] ?? null) {
            'demo' => Environment::Demo,
            'real' => Environment::Real,
            default => $context->environment,
        };
        $wallet = $context->user->findWallet($environment);

        if ($wallet === null) {
            return new LookupResult(['account' => $environment->value, 'error' => 'The customer does not have this account.']);
        }

        $assetTerm = self::text($arguments['asset'] ?? null);
        $assets = $assetTerm === null ? null : $this->findAssets($assetTerm);

        if ($assets !== null && $assets->isEmpty()) {
            return new LookupResult(['error' => 'No asset with this name.']);
        }

        $days = self::days($arguments['days'] ?? null);
        $outcome = self::text($arguments['result'] ?? null);
        $result = TradeResult::tryFrom((string) $outcome);

        $query = TradingPosition::query()
            ->where('user_id', $context->user->id)
            ->inWallet($wallet)
            ->when($assets !== null, fn (Builder $query) => $query->whereIn('asset_id', $assets->pluck('id')))
            ->when($days !== null, fn (Builder $query) => $query->where('opened_at', '>=', now()->subDays($days)))
            ->when($outcome === 'open', fn (Builder $query) => $query->whereNull('result'))
            ->when($result !== null, fn (Builder $query) => $query->where('result', $result));

        $totals = (clone $query)->toBase()
            ->selectRaw('COUNT(*) as trades, SUM(CASE WHEN result = ? THEN 1 ELSE 0 END) as won, SUM(CASE WHEN result = ? THEN 1 ELSE 0 END) as lost', [TradeResult::Won->value, TradeResult::Lost->value])
            ->selectRaw('SUM(CASE WHEN returned_cents IS NOT NULL THEN returned_cents - stake_cents ELSE 0 END) as net_cents')
            ->first();

        $positions = $query->with(['asset', 'order'])->orderByDesc('opened_at')->orderByDesc('id')->limit(self::rows($arguments['limit'] ?? null))->get();

        return new LookupResult(
            forModel: [
                'account' => $environment->value,
                'period' => $days === null ? 'all time' : "last {$days} days",
                'only_with_result' => $result?->value ?? ($outcome === 'open' ? 'open' : 'any'),
                'total_trades' => (int) $totals->trades,
                'won' => (int) $totals->won,
                'lost' => (int) $totals->lost,
                'net_result' => self::signed((int) $totals->net_cents),
                'trades' => $positions->map(fn (TradingPosition $position): array => [
                    'asset' => trim("{$position->asset?->symbol} {$position->asset?->name}"),
                    'direction' => strtoupper($position->direction->value),
                    'amount' => Money::format($position->stake_cents),
                    'opened_at' => self::moment($position->opened_at, $context),
                    'expires_at' => self::moment($position->expires_at, $context),
                    'duration' => KnowledgeBase::duration($position->order->duration_seconds),
                    'entry_price' => self::price($position->entry_price),
                    'closing_price' => self::price($position->close_price),
                    'result' => $position->result?->value ?? 'open',
                    'profit_or_loss' => $position->resultCents() === null ? null : self::signed($position->resultCents()),
                ])->all(),
            ],
            card: $positions->isEmpty() ? null : [
                'type' => 'trades',
                'account' => $environment->value,
                'total' => (int) $totals->trades,
                'items' => $positions->map(fn (TradingPosition $position): array => [
                    'id' => $position->id,
                    'symbol' => $position->asset?->symbol,
                    'direction' => $position->direction->value,
                    'stake_cents' => $position->stake_cents,
                    'result' => $position->result?->value,
                    'result_cents' => $position->resultCents(),
                    'opened_at' => $position->opened_at->toIso8601ZuluString(),
                ])->all(),
            ],
        );
    }

    private function balance(SupportContext $context): LookupResult
    {
        $accounts = [];

        foreach ([Environment::Real, Environment::Demo] as $environment) {
            $wallet = $context->user->findWallet($environment);

            if ($wallet === null) {
                continue;
            }

            $balance = $wallet->balance();
            $accounts[] = [
                'account' => $environment->value,
                'available_cents' => $balance->availableCents,
                'reserved_cents' => $balance->reservedCents,
                'withdrawable_cents' => $environment === Environment::Real ? $this->bonuses->realAvailableCents($wallet) : null,
            ];
        }

        return new LookupResult(
            forModel: [
                'account_on_screen' => $context->environment->value,
                'accounts' => array_map(fn (array $account): array => [
                    'account' => $account['account'],
                    'available' => Money::format($account['available_cents']),
                    'held_in_open_trades_or_withdrawals' => Money::format($account['reserved_cents']),
                    'can_be_withdrawn' => $account['withdrawable_cents'] === null ? 'never, it is virtual money' : Money::format($account['withdrawable_cents']),
                ], $accounts),
            ],
            card: $accounts === [] ? null : ['type' => 'balance', 'accounts' => $accounts],
        );
    }

    /**
     * @param  array<string, mixed>  $arguments
     */
    private function deposits(array $arguments, SupportContext $context): LookupResult
    {
        $days = self::days($arguments['days'] ?? null);
        $deposits = $context->user->deposits()
            ->when($days !== null, fn (Builder $query) => $query->where('created_at', '>=', now()->subDays($days)))
            ->orderByDesc('id')
            ->limit(self::rows($arguments['limit'] ?? null))
            ->get();

        return new LookupResult(
            forModel: ['deposits' => $deposits->map(fn (Deposit $deposit): array => array_filter([
                'amount' => Money::format($deposit->amount_cents),
                'created_at' => self::moment($deposit->created_at?->toImmutable(), $context),
                'credited_at' => self::moment($deposit->credited_at, $context),
                'status' => self::DEPOSIT_STATUS[$deposit->status->value],
                'review_reason' => $deposit->status === DepositStatus::Review ? (self::DEPOSIT_REVIEW[$deposit->review_reason] ?? 'awaiting verification') : null,
            ]))->all()],
            card: $deposits->isEmpty() ? null : ['type' => 'deposits', 'items' => $deposits->map(fn (Deposit $deposit): array => [
                'id' => $deposit->public_id,
                'amount_cents' => $deposit->amount_cents,
                'status' => $deposit->status->value,
                'created_at' => $deposit->created_at?->toIso8601ZuluString(),
            ])->all()],
        );
    }

    /**
     * @param  array<string, mixed>  $arguments
     */
    private function withdrawals(array $arguments, SupportContext $context): LookupResult
    {
        $days = self::days($arguments['days'] ?? null);
        $withdrawals = $context->user->withdrawals()
            ->when($days !== null, fn (Builder $query) => $query->where('created_at', '>=', now()->subDays($days)))
            ->orderByDesc('id')
            ->limit(self::rows($arguments['limit'] ?? null))
            ->get();

        return new LookupResult(
            forModel: ['withdrawals' => $withdrawals->map(fn (Withdrawal $withdrawal): array => array_filter([
                'amount' => Money::format($withdrawal->amount_cents),
                'requested_at' => self::moment($withdrawal->created_at?->toImmutable(), $context),
                'completed_at' => self::moment($withdrawal->completed_at, $context),
                'status' => self::WITHDRAWAL_STATUS[$withdrawal->status->value],
                'received_after_fee' => $withdrawal->status === WithdrawalStatus::Completed && $withdrawal->received_cents !== null ? Money::format($withdrawal->received_cents) : null,
            ]))->all()],
            card: $withdrawals->isEmpty() ? null : ['type' => 'withdrawals', 'items' => $withdrawals->map(fn (Withdrawal $withdrawal): array => [
                'id' => $withdrawal->public_id,
                'amount_cents' => $withdrawal->amount_cents,
                'status' => $withdrawal->status->value,
                'created_at' => $withdrawal->created_at?->toIso8601ZuluString(),
            ])->all()],
        );
    }

    private function bonusesOf(SupportContext $context): LookupResult
    {
        $grants = $this->bonuses->activeGrants($context->user);

        return new LookupResult(
            forModel: ['bonuses_in_progress' => $grants->map(fn (BonusGrant $grant): array => [
                'coupon' => $grant->promotion?->code,
                'bonus' => Money::format($grant->bonus_cents),
                'bonus_balance' => Money::format($grant->balance_cents),
                'volume_required' => Money::format($grant->required_turnover_cents),
                'volume_done' => Money::format($grant->turnover_cents),
                'volume_missing' => Money::format(max(0, $grant->required_turnover_cents - $grant->turnover_cents)),
            ])->all()],
            card: $grants->isEmpty() ? null : ['type' => 'bonuses', 'items' => $grants->map(fn (BonusGrant $grant): array => [
                'id' => $grant->id,
                'code' => $grant->promotion?->code,
                'bonus_cents' => $grant->bonus_cents,
                'turnover_cents' => $grant->turnover_cents,
                'required_turnover_cents' => $grant->required_turnover_cents,
            ])->all()],
        );
    }

    /**
     * @param  array<string, mixed>  $arguments
     */
    private function asset(array $arguments): LookupResult
    {
        $term = self::text($arguments['asset'] ?? null);
        $assets = $term === null ? new Collection : $this->findAssets($term)->where('is_active', true)->take(self::DEFAULT_ROWS);

        return new LookupResult($assets->isEmpty() ? ['error' => 'No asset with this name.'] : ['assets' => $assets->map(function (Asset $asset): array {
            $provider = $this->providers->find($asset->provider_code);

            return [
                'symbol' => $asset->symbol,
                'name' => $asset->name,
                'payout' => KnowledgeBase::percent($asset->payout_rate_bps),
                'can_be_traded' => $provider !== null && $provider->isConfigured() && $provider->supportsSimulatedTrading(),
                'market_open_now' => $this->hours->isOpen($asset->session, CarbonImmutable::now('UTC')),
                'trading_hours' => $this->hours->label($asset->session),
            ];
        })->values()->all()]);
    }

    private function tournaments(SupportContext $context): LookupResult
    {
        $tournaments = Tournament::query()
            ->whereNull('canceled_at')
            ->whereNull('finalized_at')
            ->where('ends_at', '>', now())
            ->orderBy('starts_at')
            ->limit(self::DEFAULT_ROWS)
            ->get();
        $joined = $context->user->tournamentEntries()->pluck('tournament_id');

        return new LookupResult(['tournaments' => $tournaments->map(fn (Tournament $tournament): array => [
            'title' => $tournament->title,
            'status' => $tournament->status(),
            'starts_at' => self::moment($tournament->starts_at, $context),
            'ends_at' => self::moment($tournament->ends_at, $context),
            'entry_fee' => $tournament->entry_fee_cents > 0 ? Money::format($tournament->entry_fee_cents) : 'free',
            'minimum_balance' => $tournament->min_balance_cents > 0 ? Money::format($tournament->min_balance_cents) : 'none',
            'total_prizes' => Money::format($tournament->prize_pool_cents),
            'customer_joined' => $joined->contains($tournament->id),
        ])->all()]);
    }

    /**
     * An exact symbol ("BTC", "BTC/USD") wins over a name that contains the term.
     *
     * @return Collection<int, Asset>
     */
    private function findAssets(string $term): Collection
    {
        $wanted = KnowledgeBase::normalize($term);
        $compact = str_replace(' ', '', $wanted);

        if ($compact === '') {
            return new Collection;
        }

        $assets = Asset::query()->orderBy('id')->get(['id', 'symbol', 'name', 'provider_code', 'session', 'payout_rate_bps', 'is_active'])->toBase();
        $exact = $assets->filter(function (Asset $asset) use ($compact): bool {
            $symbol = KnowledgeBase::normalize($asset->symbol);

            return str_replace(' ', '', $symbol) === $compact || explode(' ', $symbol)[0] === $compact;
        });

        return $exact->isNotEmpty() ? $exact : $assets->filter(fn (Asset $asset): bool => str_contains(KnowledgeBase::normalize("{$asset->name} {$asset->symbol}"), $wanted));
    }

    /**
     * @param  array<string, array<string, mixed>>  $properties
     * @param  list<string>  $required
     * @return array<string, mixed>
     */
    private function tool(string $name, string $description, array $properties = [], array $required = []): array
    {
        return ['type' => 'function', 'function' => [
            'name' => $name,
            'description' => $description,
            'parameters' => ['type' => 'object', 'properties' => (object) $properties, 'required' => $required],
        ]];
    }

    private static function text(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? mb_substr(trim($value), 0, 60) : null;
    }

    private static function days(mixed $value): ?int
    {
        return is_numeric($value) && (int) $value > 0 ? min((int) $value, self::MAX_DAYS) : null;
    }

    private static function rows(mixed $value): int
    {
        return is_numeric($value) ? max(1, min((int) $value, self::MAX_ROWS)) : self::DEFAULT_ROWS;
    }

    private static function signed(int $cents): string
    {
        return ($cents > 0 ? '+' : ($cents < 0 ? '-' : '')).Money::format(abs($cents));
    }

    private static function price(?string $price): ?string
    {
        return $price === null || ! str_contains($price, '.') ? $price : rtrim(rtrim($price, '0'), '.');
    }

    private static function moment(?CarbonImmutable $moment, SupportContext $context): ?string
    {
        return $moment?->setTimezone($context->timezone)->format('d/m/Y H:i:s');
    }
}
