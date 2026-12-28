<?php

namespace App\Domain\Support;

use App\Domain\Market\MarketHours;
use App\Domain\Market\ProviderRegistry;
use App\Domain\Support\Data\LookupResult;
use App\Domain\Support\Data\SupportContext;
use App\Domain\Support\Data\ToolCall;
use App\Models\Asset;
use App\Models\Tournament;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * What anyone can see on the platform: help topics, assets and tournaments.
 */
class PlatformLookups
{
    private const MAX_ROWS = 5;

    private const MAX_TOPICS = 4;

    public function __construct(
        private KnowledgeBase $knowledge,
        private ProviderRegistry $providers,
        private MarketHours $hours,
    ) {}

    public function help(ToolCall $call): LookupResult
    {
        $topics = $this->knowledge->search((string) $call->text('query'), self::MAX_TOPICS);

        return new LookupResult($topics === [] ? ['error' => 'Nothing found.'] : ['topics' => $topics]);
    }

    public function asset(ToolCall $call): LookupResult
    {
        $term = $call->text('asset');
        $assets = $term === null ? new Collection : $this->findAssets($term)->where('is_active', true)->take(self::MAX_ROWS);

        return new LookupResult($assets->isEmpty() ? ['error' => 'No asset with this name.'] : ['assets' => $assets->map(function (Asset $asset): array {
            $provider = $this->providers->find($asset->provider_code);

            return [
                'symbol' => $asset->symbol,
                'name' => $asset->name,
                'payout' => KnowledgeBase::percent($asset->payout_rate_bps),
                'can_be_traded' => $provider !== null && $provider->isConfigured() && $provider->supportsSimulatedTrading(),
                'otc_platform_quote' => $this->providers->isSimulated($asset->provider_code),
                'real_money_allowed' => $asset->allowsRealMoney(),
                'market_open_now' => $this->hours->isOpen($asset->session, CarbonImmutable::now('UTC')),
                'trading_hours' => $this->hours->label($asset->session),
            ];
        })->values()->all()]);
    }

    public function tournaments(SupportContext $context): LookupResult
    {
        $tournaments = Tournament::query()
            ->whereNull('canceled_at')
            ->whereNull('finalized_at')
            ->where('ends_at', '>', now())
            ->orderBy('starts_at')
            ->limit(self::MAX_ROWS)
            ->get();
        $joined = $context->user->tournamentEntries()->pluck('tournament_id');

        return new LookupResult(['tournaments' => $tournaments->map(fn (Tournament $tournament): array => [
            'title' => $tournament->title,
            'status' => $tournament->status(),
            'starts_at' => $context->localTime($tournament->starts_at),
            'ends_at' => $context->localTime($tournament->ends_at),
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
    public function findAssets(string $term): Collection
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
}
