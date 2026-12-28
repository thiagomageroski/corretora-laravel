<?php

namespace App\Http\Controllers;

use App\Domain\Market\AssetCatalogQuery;
use App\Domain\Market\AssetViews;
use App\Domain\Market\CandleService;
use App\Domain\Market\ProviderRegistry;
use App\Domain\Trading\PerformanceSummary;
use App\Enums\CandleInterval;
use App\Enums\DepositStatus;
use App\Enums\Environment;
use App\Enums\LedgerEntryType;
use App\Enums\WithdrawalStatus;
use App\Http\Resources\AssetResource;
use App\Http\Resources\DepositResource;
use App\Http\Resources\PositionResource;
use App\Http\Resources\WithdrawalResource;
use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\WalletTransaction;
use App\Support\TradingEnvironment;
use App\Support\WalletSummary;
use Illuminate\Auth\SessionGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PageController extends Controller
{
    public function landing(CandleService $candles, ProviderRegistry $providers): Response
    {
        // Providers whose assets can really be traded: a live feed plus the price at the second of expiry.
        $tradableProviders = Asset::query()->active()->whereNotNull('provider_code')->distinct()->pluck('provider_code')
            ->filter(function (string $code) use ($providers): bool {
                $provider = $providers->find($code);

                return $provider !== null && $provider->isConfigured() && $provider->supportsSimulatedTrading();
            })
            ->values()
            ->all();

        // Assets that only take demo trades are left out, so the public page does not advertise them.
        $tradableByCategory = Asset::query()->active()->whereIn('provider_code', $tradableProviders)
            ->get(['id', 'asset_category_id', 'provider_code', 'provider_symbol'])
            ->filter(fn (Asset $asset): bool => $asset->allowsRealMoney())
            ->countBy('asset_category_id');

        return Inertia::render('Landing', [
            'categories' => AssetCategory::query()
                ->withCount(['assets' => fn ($query) => $query->active()])
                ->orderBy('sort')
                ->get(['id', 'code', 'name'])
                ->each(fn (AssetCategory $category) => $category->setAttribute('tradable_count', $tradableByCategory->get($category->id, 0))),
            'canRegister' => ! Auth::check(),
            'snapshot' => $this->quoteSnapshot(),
            'figures' => [
                'payout_percent' => intdiv((int) config('platform.trading.default_payout_bps'), 100),
                'payout_bps' => (int) config('platform.trading.default_payout_bps'),
                'min_stake_cents' => (int) config('platform.trading.min_stake_cents'),
                'max_stake_cents' => (int) config('platform.trading.max_stake_cents'),
                'durations_seconds' => config('platform.trading.durations_seconds'),
                'demo_balance_cents' => (int) config('platform.demo.initial_balance_cents'),
                'min_deposit_cents' => (int) config('platform.real.min_deposit_cents'),
                'min_withdrawal_cents' => (int) config('platform.real.min_withdrawal_cents'),
                'daily_withdrawal_limit_cents' => (int) config('platform.real.daily_withdrawal_limit_cents'),
            ],
            'heroChart' => Inertia::defer(function () use ($candles): ?array {
                $asset = Asset::query()->active()->where('symbol', 'BTC/USD')->first();

                return $asset === null ? null : $candles->history($asset, CandleInterval::OneHour, 96);
            }),
        ]);
    }

    public function account(): Response
    {
        return Inertia::render('Account');
    }

    /**
     * Real stored quotes for the public page; empty when none have been received.
     *
     * @return list<array<string, mixed>>
     */
    private function quoteSnapshot(): array
    {
        return Asset::query()
            ->active()
            ->with('quote')
            ->whereHas('quote')
            ->orderBy('id')
            ->whereRelation('category', 'code', 'crypto')
            ->limit(14)
            ->get()
            ->map(fn (Asset $asset): array => [
                'id' => $asset->id,
                'symbol' => $asset->symbol,
                'name' => $asset->name,
                'price' => $asset->quote->price,
                'open_24h' => $asset->quote->open_24h,
                'source' => $asset->quote->source,
                'source_at' => $asset->quote->source_at->toIso8601ZuluString(),
            ])
            ->all();
    }

    public function terms(): Response
    {
        return Inertia::render('Legal/Terms', [
            'trading' => $this->tradingRules(),
            'real' => $this->realLimits(),
            'bonus' => [
                'rollover_multiplier' => (int) config('platform.bonus.rollover_multiplier'),
                'coupon_days' => (int) config('platform.bonus.coupon_days'),
            ],
            'company' => $this->legalEntity(),
        ]);
    }

    public function risks(): Response
    {
        return Inertia::render('Legal/Risks', [
            'trading' => $this->tradingRules(),
            'company' => $this->legalEntity(),
        ]);
    }

    public function privacy(): Response
    {
        return Inertia::render('Legal/Privacy', [
            'real' => $this->realLimits(),
            'company' => $this->legalEntity(),
        ]);
    }

    public function cookies(): Response
    {
        /** @var SessionGuard $guard */
        $guard = Auth::guard('web');

        return Inertia::render('Legal/Cookies', [
            'company' => $this->legalEntity(),
            // The real names and lifetimes, so the policy never drifts from what the browser receives.
            'cookies' => [
                'session_name' => (string) config('session.cookie'),
                'session_minutes' => (int) config('session.lifetime'),
                'remember_name' => $guard->getRecallerName(),
                'remember_days' => intdiv((int) config('auth.guards.web.remember'), 60 * 24),
            ],
        ]);
    }

    public function antiMoneyLaundering(): Response
    {
        return Inertia::render('Legal/AntiMoneyLaundering', [
            'real' => $this->realLimits(),
            'company' => $this->legalEntity(),
        ]);
    }

    public function terminal(Request $request, AssetCatalogQuery $catalog): Response
    {
        $user = $request->user();
        $wallet = TradingEnvironment::wallet($request);
        $requested = $request->integer('asset');

        // Arriving with ?asset= (from the catalog or an asset page) is choosing that asset.
        if ($requested > 0 && Asset::query()->active()->whereKey($requested)->exists()) {
            AssetViews::record($user, $requested);
        }

        return Inertia::render('Terminal', [
            'assets' => AssetResource::collection($catalog->for($user)->get()),
            'categories' => AssetCategory::query()->orderBy('sort')->get(['code', 'name']),
            'recentAssetIds' => DB::table('asset_views')
                ->where('user_id', $user->id)->orderByDesc('viewed_at')->limit(8)->pluck('asset_id'),
            'wallet' => WalletSummary::of($wallet),
            'openPositions' => PositionResource::collection(
                $user->positions()->inWallet($wallet)->open()->with('asset')->orderBy('expires_at')->get(),
            ),
            'closedPositions' => PositionResource::collection(
                $user->positions()->inWallet($wallet)->closed()->with('asset')->orderByDesc('settled_at')->limit(30)->get(),
            ),
            'rules' => $this->tradingRules(),
            'showTour' => $user->tour_seen_at === null,
        ]);
    }

    /**
     * Ledger entry types shown together under one filter of the transaction history.
     *
     * @var array<string, list<LedgerEntryType>>
     */
    private const TRANSACTION_GROUPS = [
        'depositos' => [LedgerEntryType::DepositCredit, LedgerEntryType::DepositReversal],
        'saques' => [LedgerEntryType::WithdrawalReserve, LedgerEntryType::WithdrawalPayout, LedgerEntryType::WithdrawalRelease],
        'operacoes' => [LedgerEntryType::PositionReserve, LedgerEntryType::PositionSettlement],
        'promocoes' => [LedgerEntryType::BonusCredit, LedgerEntryType::BonusForfeit, LedgerEntryType::TournamentFee, LedgerEntryType::TournamentRefund, LedgerEntryType::TournamentPrize, LedgerEntryType::TournamentGrant],
        'ajustes' => [LedgerEntryType::DemoGrant, LedgerEntryType::DemoReset, LedgerEntryType::AdminAdjustment],
    ];

    /**
     * Every movement of one of the user's balances, plus the PIX deposits and
     * withdrawals of the real account with their status.
     */
    public function transactions(Request $request): Response
    {
        $filters = $request->validate([
            'conta' => ['nullable', Rule::in([Environment::Demo->value, Environment::Real->value])],
            'tipo' => ['nullable', Rule::in(array_keys(self::TRANSACTION_GROUPS))],
        ]);

        $user = $request->user();
        $realWallet = $user->findRealWallet();
        $environment = Environment::tryFrom($filters['conta'] ?? '') ?? TradingEnvironment::current($request);

        if ($environment === Environment::Real && $realWallet === null) {
            $environment = Environment::Demo;
        }

        $isReal = $environment === Environment::Real;
        $wallet = $isReal ? $realWallet : $user->demoWallet();
        $group = $filters['tipo'] ?? null;

        return Inertia::render('Transactions', [
            'account' => $environment->value,
            'hasReal' => $realWallet !== null,
            'filter' => $group,
            'wallet' => WalletSummary::of($wallet),
            'demoReset' => $isReal ? null : [
                'options_cents' => config('platform.demo.reset_options_cents'),
                'min_cents' => min(config('platform.demo.reset_options_cents')),
                'max_cents' => max(config('platform.demo.reset_options_cents')),
            ],
            'totals' => $isReal ? [
                'deposited_cents' => (int) $user->deposits()->where('status', DepositStatus::Completed)->sum('amount_cents'),
                'withdrawn_cents' => (int) $user->withdrawals()->where('status', WithdrawalStatus::Completed)->sum('amount_cents'),
            ] : null,
            'deposits' => $isReal ? DepositResource::collection($user->deposits()->orderByDesc('id')->limit(50)->get()) : [],
            'withdrawals' => $isReal ? WithdrawalResource::collection($user->withdrawals()->orderByDesc('id')->limit(50)->get()) : [],
            'entries' => $wallet->transactions()
                ->when($group !== null, fn ($query) => $query->whereIn('type', self::TRANSACTION_GROUPS[$group]))
                ->orderByDesc('seq')
                ->paginate(30)
                ->withQueryString()
                ->through(fn (WalletTransaction $entry): array => [
                    'id' => $entry->id,
                    'seq' => $entry->seq,
                    'type' => $entry->type->value,
                    'available_delta_cents' => $entry->available_delta_cents,
                    'reserved_delta_cents' => $entry->reserved_delta_cents,
                    'available_after_cents' => $entry->available_after_cents,
                    'reserved_after_cents' => $entry->reserved_after_cents,
                    'reason' => $entry->reason,
                    'created_at' => $entry->created_at?->toIso8601ZuluString(),
                ]),
        ]);
    }

    public function history(Request $request, PerformanceSummary $performance): Response
    {
        $filters = $request->validate(['result' => ['nullable', 'in:open,won,lost,neutral,voided']]);
        $result = $filters['result'] ?? null;
        $user = $request->user();
        $wallet = TradingEnvironment::wallet($request);

        return Inertia::render('History', [
            'positions' => PositionResource::collection(
                $user->positions()->inWallet($wallet)->with('asset')
                    ->when($result === 'open', fn ($query) => $query->open())
                    ->when($result !== null && $result !== 'open', fn ($query) => $query->where('result', $result))
                    ->orderByDesc('id')
                    ->paginate(30)
                    ->withQueryString(),
            ),
            'performance' => $performance->for($user, $wallet ?? Environment::Demo),
            'filter' => $result,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function tradingRules(): array
    {
        $trading = config('platform.trading');

        return [
            'min_stake_cents' => $trading['min_stake_cents'],
            'max_stake_cents' => $trading['max_stake_cents'],
            'durations_seconds' => $trading['durations_seconds'],
            'max_entry_quote_age_seconds' => $trading['max_entry_quote_age_seconds'],
            'settlement_grace_seconds' => $trading['settlement_grace_seconds'],
            'rules_version' => $trading['rules_version'],
            'default_payout_bps' => $trading['default_payout_bps'],
        ];
    }

    /**
     * @return array{minimum_age: int, min_deposit_cents: int, min_withdrawal_cents: int, daily_withdrawal_limit_cents: int, require_payer_match: bool}
     */
    private function realLimits(): array
    {
        return [
            'minimum_age' => (int) config('platform.real.minimum_age'),
            'min_deposit_cents' => (int) config('platform.real.min_deposit_cents'),
            'min_withdrawal_cents' => (int) config('platform.real.min_withdrawal_cents'),
            'daily_withdrawal_limit_cents' => (int) config('platform.real.daily_withdrawal_limit_cents'),
            'require_payer_match' => (bool) config('platform.real.require_payer_match'),
        ];
    }

    /**
     * Who runs the platform, as configured in the admin panel. Empty fields are null.
     *
     * @return array{name: ?string, document: ?string, address: ?string, contact_email: ?string, privacy_email: ?string}
     */
    private function legalEntity(): array
    {
        return [
            'name' => config('platform.legal.company_name') ?: null,
            'document' => config('platform.legal.company_document') ?: null,
            'address' => config('platform.legal.address') ?: null,
            'contact_email' => config('platform.legal.contact_email') ?: null,
            'privacy_email' => config('platform.legal.privacy_email') ?: null,
        ];
    }
}
