<?php

namespace Tests\Feature;

use App\Domain\Market\CandleService;
use App\Domain\Market\Data\QuoteData;
use App\Domain\Market\ProviderRegistry;
use App\Domain\Market\Providers\ForexLabProvider;
use App\Domain\Market\ProviderUnavailable;
use App\Domain\Trading\SettlePosition;
use App\Enums\CandleInterval;
use App\Enums\QuoteDelivery;
use App\Enums\TradeResult;
use App\Models\Asset;
use App\Models\TradingPosition;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\AssetCatalog;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class ForexLabTest extends TestCase
{
    use RefreshDatabase;

    private const NOW_MS = 1_794_009_124_250;

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake();
        config(['market.providers.forexlab.api_key' => 'secret']);
    }

    private function forexAsset(string $price = '1.1000000000'): Asset
    {
        return Asset::factory()
            ->state(['symbol' => 'EUR/USD', 'provider_code' => 'forexlab', 'provider_symbol' => 'EUR/USD', 'price_basis' => null])
            ->withQuote($price)
            ->create();
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function quoteRow(array $overrides = []): array
    {
        return ['symbol' => 'EUR/USD', 'close' => '1.10010', 'open' => '1.09000', 'high' => '1.11000', 'low' => '1.08000', 'timestamp_ms' => self::NOW_MS, 'tradable' => true, 'reason' => null, ...$overrides];
    }

    /**
     * @return array<string, mixed>
     */
    private function order(Asset $asset): array
    {
        return ['asset_id' => $asset->id, 'direction' => 'call', 'stake_cents' => 5_000, 'duration_seconds' => 60, 'idempotency_key' => (string) Str::uuid()];
    }

    /**
     * Answers /price_at like the API: the expiry gets the close price (after the
     * given number of "pending" answers), and any other instant the entry price.
     */
    private function fakePrices(TradingPosition $position, string $entrySource = 'gmo', string $expirySource = 'gmo', int $pendingAnswers = 0): void
    {
        $expiryMs = $position->expires_at->getTimestampMs();

        Http::fake(['*/price_at*' => function (Request $request) use ($expiryMs, $entrySource, $expirySource, &$pendingAnswers) {
            if ((int) $request['at'] !== $expiryMs) {
                return Http::response(['price' => '1.10000', 'price_at' => (int) $request['at'] - 1, 'final' => true, 'reason' => null, 'source' => $entrySource, 'status' => 'ok']);
            }

            if ($pendingAnswers-- > 0) {
                return Http::response(['price' => null, 'price_at' => null, 'final' => false, 'reason' => 'pending', 'source' => $expirySource, 'status' => 'ok']);
            }

            return Http::response(['price' => '1.10001', 'price_at' => $expiryMs - 1, 'final' => true, 'reason' => null, 'source' => $expirySource, 'status' => 'ok']);
        }]);
    }

    private function openPosition(User $user): TradingPosition
    {
        $this->actingAs($user)->postJson('/api/v1/positions', $this->order($this->forexAsset()))->assertCreated();

        return TradingPosition::query()->firstOrFail();
    }

    #[Test]
    public function it_makes_no_requests_without_a_key(): void
    {
        config(['market.providers.forexlab.api_key' => null]);
        Http::fake();
        $provider = app(ProviderRegistry::class)->find('forexlab');

        $this->assertFalse($provider->isConfigured());

        try {
            $provider->fetchQuotes(['EUR/USD']);
            $this->fail('Expected ProviderUnavailable.');
        } catch (ProviderUnavailable) {
            Http::assertNothingSent();
        }
    }

    #[Test]
    public function only_tradable_quotes_are_returned_as_current(): void
    {
        Http::fake(['*/quote*' => Http::response([
            'EUR/USD' => $this->quoteRow(),
            'USD/JPY' => $this->quoteRow(['close' => '160.500', 'tradable' => false, 'reason' => 'Mercado fechado no momento']),
            'GBP/USD' => ['code' => 503, 'message' => 'no quote yet', 'status' => 'error'],
        ])]);
        $provider = app(ForexLabProvider::class);
        $symbols = ['EUR/USD', 'USD/JPY', 'GBP/USD'];

        $open = $provider->fetchQuotes($symbols);
        $closed = $provider->fetchClosedQuotes($symbols);

        $this->assertSame(['EUR/USD'], array_map(fn (QuoteData $quote): string => $quote->providerSymbol, $open));
        $this->assertSame('1.10010', $open[0]->price);
        $this->assertSame(self::NOW_MS, $open[0]->sourceAt->getTimestampMs());
        $this->assertSame(['USD/JPY'], array_map(fn (QuoteData $quote): string => $quote->providerSymbol, $closed));
        Http::assertSent(fn (Request $request): bool => $request->hasHeader('Authorization', 'apikey secret') && ! str_contains($request->url(), 'secret'));
    }

    #[Test]
    public function a_single_symbol_response_is_mapped_too(): void
    {
        Http::fake(['*/quote*' => Http::response($this->quoteRow(['open' => null]))]);

        $quotes = app(ForexLabProvider::class)->fetchQuotes(['EUR/USD']);

        $this->assertCount(1, $quotes);
        $this->assertNull($quotes[0]->open);
    }

    #[Test]
    public function stream_events_become_quotes_unless_the_pair_cannot_be_traded(): void
    {
        $provider = app(ForexLabProvider::class);
        $event = ['event' => 'price', 'symbol' => 'USD/JPY', 'price' => 160.5, 'open' => 159, 'high' => 161, 'low' => 158.25, 'digits' => 3, 'timestamp_ms' => self::NOW_MS, 'tradable' => true];

        $quote = $provider->parseStreamMessage((string) json_encode($event));

        $this->assertSame(['160.500', '159.000', '158.250'], [$quote?->price, $quote?->open, $quote?->low]);
        $this->assertSame(QuoteDelivery::Stream, $quote->delivery);
        $this->assertSame(self::NOW_MS, $quote->sourceAt->getTimestampMs());
        $this->assertNull($provider->parseStreamMessage((string) json_encode(['tradable' => false, ...array_diff_key($event, ['tradable' => 1])])));
        $this->assertNull($provider->parseStreamMessage('{"event":"heartbeat","status":"ok"}'));
        $this->assertNull($provider->parseStreamMessage('not json'));
        $this->assertSame('ws://127.0.0.1:8090/v1/quotes/price', $provider->streamUrl());
    }

    #[Test]
    public function one_second_candles_and_older_history_are_requested_as_the_api_expects(): void
    {
        Http::fake(['*/time_series*' => Http::sequence()
            ->push(['status' => 'ok', 'values' => [['datetime' => '2026-11-06 12:00:01', 'open' => '1.1', 'high' => '1.3', 'low' => '1.0', 'close' => '1.2']]])
            ->push(['status' => 'ok', 'values' => []])]);
        $asset = $this->forexAsset();
        $service = app(CandleService::class);

        $seconds = $service->history($asset, CandleInterval::OneSecond, 10);
        $older = $service->history($asset, CandleInterval::OneMinute, 10, 1_793_966_400);

        $this->assertSame(['ok', 1_793_966_401], [$seconds['status'], $seconds['candles'][0]['time']]);
        $this->assertSame(['ok', []], [$older['status'], $older['candles']]);
        Http::assertSent(fn (Request $request): bool => $request['interval'] === '1s');
        Http::assertSent(fn (Request $request): bool => $request['interval'] === '1min' && $request['end_date'] === '2026-11-06 11:59:59');
    }

    #[Test]
    public function a_demo_contract_settles_at_the_price_before_expiry(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $position = $this->openPosition($user);
        $expiryMs = $position->expires_at->getTimestampMs();
        $this->fakePrices($position, pendingAnswers: 1);
        $settle = app(SettlePosition::class);
        $now = CarbonImmutable::createFromTimestampMsUTC($expiryMs + 500);

        $this->assertFalse($settle->handle($position, $now), 'An unconfirmed instant must wait.');
        $this->assertTrue($settle->handle($position, $now));

        $position->refresh();
        $this->assertSame(TradeResult::Won, $position->result);
        $this->assertSame('forexlab', $position->close_source);
        $this->assertTrue($position->close_source_at->isBefore($position->expires_at));
        Http::assertSent(fn (Request $request): bool => (int) $request['at'] === $expiryMs && $request['symbol'] === 'EUR/USD');
    }

    #[Test]
    public function a_contract_without_a_reference_price_is_refunded_after_the_grace_period(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $position = $this->openPosition($user);
        Http::fake(['*/price_at*' => Http::response(['price' => null, 'price_at' => null, 'final' => true, 'reason' => 'no_data', 'status' => 'ok'])]);
        $grace = (int) config('platform.trading.settlement_grace_seconds');

        $this->assertTrue(app(SettlePosition::class)->handle($position, $position->expires_at->addSeconds($grace)));

        $this->assertSame(TradeResult::Voided, $position->refresh()->result);
        $this->assertSame(1_000_000, $user->demoWallet()->balance()->availableCents);
    }

    #[Test]
    public function a_real_contract_on_a_directly_quoted_pair_settles_with_real_money(): void
    {
        config(['platform.real_money_enabled' => true]);
        $user = User::factory()->withRealAccount(100_000)->create();
        $this->actingAs($user)->postJson('/api/v1/positions', [...$this->order($this->forexAsset()), 'environment' => 'real'])->assertCreated();
        $position = TradingPosition::query()->firstOrFail();
        $expiryMs = $position->expires_at->getTimestampMs();
        $this->fakePrices($position);

        $this->assertTrue(app(SettlePosition::class)->handle($position, CarbonImmutable::createFromTimestampMsUTC($expiryMs + 500)));

        $this->assertSame(TradeResult::Won, $position->refresh()->result);
        $this->assertSame(100_000 + intdiv(5_000 * $position->payout_rate_bps, 10_000), $user->findRealWallet()->balance()->availableCents);
    }

    #[Test]
    public function a_contract_whose_price_source_switched_is_refunded(): void
    {
        config(['platform.real_money_enabled' => true]);
        $user = User::factory()->withRealAccount(100_000)->create();
        $this->actingAs($user)->postJson('/api/v1/positions', [...$this->order($this->forexAsset()), 'environment' => 'real'])->assertCreated();
        $position = TradingPosition::query()->firstOrFail();
        $this->fakePrices($position, entrySource: 'gmo', expirySource: 'kraken');

        $this->assertTrue(app(SettlePosition::class)->handle($position, $position->expires_at->addMilliseconds(500)));

        $position->refresh();
        $this->assertSame([TradeResult::Voided, 'source_changed'], [$position->result, $position->void_reason]);
        $this->assertSame(100_000, $user->findRealWallet()->balance()->availableCents);
        Http::assertSent(fn (Request $request): bool => (int) $request['at'] === $position->entry_source_at->addSecond()->getTimestampMs());
    }

    #[Test]
    public function a_close_waits_while_its_source_cannot_be_checked(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $position = $this->openPosition($user);
        $expiryMs = $position->expires_at->getTimestampMs();
        Http::fake(['*/price_at*' => fn (Request $request) => (int) $request['at'] === $expiryMs
            ? Http::response(['price' => '1.10001', 'price_at' => $expiryMs - 1, 'final' => true, 'reason' => null, 'source' => 'gmo', 'status' => 'ok'])
            : Http::response(['code' => 502, 'message' => 'A fonte de preços não respondeu', 'status' => 'error'], 502)]);
        $grace = (int) config('platform.trading.settlement_grace_seconds');

        $this->assertFalse(app(SettlePosition::class)->handle($position, $position->expires_at->addSecond()));
        $this->assertNull($position->refresh()->result);

        $this->assertTrue(app(SettlePosition::class)->handle($position, $position->expires_at->addSeconds($grace)));
        $this->assertSame([TradeResult::Voided, 'no_reference_price'], [$position->refresh()->result, $position->void_reason]);
    }

    #[Test]
    public function a_pair_priced_through_another_quote_takes_demo_trades_only(): void
    {
        config(['platform.real_money_enabled' => true]);
        $user = User::factory()->withDemoWallet()->withRealAccount(100_000)->create();
        $eurBrl = Asset::factory()
            ->state(['symbol' => 'EUR/BRL', 'provider_code' => 'forexlab', 'provider_symbol' => 'EUR/BRL', 'price_basis' => null])
            ->withQuote('5.6500000000')
            ->create();

        $this->actingAs($user)->postJson('/api/v1/positions', [...$this->order($eurBrl), 'environment' => 'real'])
            ->assertUnprocessable()
            ->assertJsonPath('code', 'asset_demo_only');
        $this->actingAs($user)->postJson('/api/v1/positions', $this->order($eurBrl))->assertCreated();

        $this->assertSame(100_000, $user->findRealWallet()->balance()->availableCents);
    }

    #[Test]
    public function the_server_can_open_every_pair_to_real_money(): void
    {
        $_ENV['FOREXLAB_REAL_MONEY_ALL_PAIRS'] = $_SERVER['FOREXLAB_REAL_MONEY_ALL_PAIRS'] = 'true';

        try {
            $market = require config_path('market.php');
        } finally {
            unset($_ENV['FOREXLAB_REAL_MONEY_ALL_PAIRS'], $_SERVER['FOREXLAB_REAL_MONEY_ALL_PAIRS']);
        }

        config(['platform.real_money_enabled' => true, 'market.providers.forexlab.real_money_symbols' => $market['providers']['forexlab']['real_money_symbols']]);
        $user = User::factory()->withDemoWallet()->withRealAccount(100_000)->create();
        $eurBrl = Asset::factory()
            ->state(['symbol' => 'EUR/BRL', 'provider_code' => 'forexlab', 'provider_symbol' => 'EUR/BRL', 'price_basis' => null])
            ->withQuote('5.6500000000')
            ->create();

        $this->actingAs($user)->postJson('/api/v1/positions', [...$this->order($eurBrl), 'environment' => 'real'])->assertCreated();

        $this->assertSame(95_000, $user->findRealWallet()->balance()->availableCents);
    }

    #[Test]
    public function the_admin_switch_takes_forex_off_the_real_account(): void
    {
        config(['platform.real_money_enabled' => true, 'platform.real_forex_enabled' => false]);
        $user = User::factory()->withDemoWallet()->withRealAccount(100_000)->create();
        $eurUsd = $this->forexAsset();

        $this->actingAs($user)->postJson('/api/v1/positions', [...$this->order($eurUsd), 'environment' => 'real'])
            ->assertUnprocessable()
            ->assertJsonPath('code', 'asset_demo_only');
        $this->actingAs($user)->getJson('/api/v1/assets')->assertOk()->assertJsonPath('data.0.real_money_allowed', false);
        $this->actingAs($user)->postJson('/api/v1/positions', $this->order($eurUsd))->assertCreated();
    }

    #[Test]
    public function the_asset_list_tells_which_pairs_take_real_money(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $this->forexAsset();
        Asset::factory()->state(['symbol' => 'EUR/BRL', 'provider_code' => 'forexlab', 'provider_symbol' => 'EUR/BRL'])->create();

        $flags = collect($this->actingAs($user)->getJson('/api/v1/assets')->assertOk()->json('data'))->pluck('real_money_allowed', 'symbol')->all();

        $this->assertSame(['EUR/USD' => true, 'EUR/BRL' => false], $flags);
    }

    #[Test]
    public function the_public_page_counts_only_the_pairs_that_take_real_money(): void
    {
        $this->forexAsset();
        Asset::factory()->state(['symbol' => 'EUR/BRL', 'provider_code' => 'forexlab', 'provider_symbol' => 'EUR/BRL'])->create();

        $this->get('/')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('categories.0.assets_count', 2)
            ->where('categories.0.tradable_count', 1));
    }

    #[Test]
    public function every_real_money_pair_is_a_forex_lab_pair_of_the_catalog(): void
    {
        $catalog = collect(AssetCatalog::assets())->where('provider_code', 'forexlab')->pluck('symbol');
        $realMoney = config('market.providers.forexlab.real_money_symbols');

        $this->assertCount(13, $realMoney);
        $this->assertSame([], array_values(array_diff($realMoney, $catalog->all())));
    }

    #[Test]
    public function the_migration_moves_only_the_covered_forex_pairs(): void
    {
        $eurUsd = Asset::factory()->state(['provider_code' => 'twelvedata', 'provider_symbol' => 'EUR/USD', 'session' => 'fx'])->create();
        $usdJpy = Asset::factory()->state(['provider_code' => 'twelvedata', 'provider_symbol' => 'USD/JPY', 'session' => 'fx'])->create();
        $usdPln = Asset::factory()->state(['provider_code' => 'twelvedata', 'provider_symbol' => 'USD/PLN', 'session' => 'fx'])->create();
        $stock = Asset::factory()->state(['provider_code' => 'twelvedata', 'provider_symbol' => 'AAPL', 'session' => 'us_equities'])->create();
        $migration = require database_path('migrations/2026_12_26_120000_move_forex_pairs_to_forex_lab.php');

        $migration->up();

        $this->assertSame(['forexlab', 'always'], [$eurUsd->refresh()->provider_code, $eurUsd->session]);
        $this->assertSame(['forexlab', 'fx'], [$usdJpy->refresh()->provider_code, $usdJpy->session]);
        $this->assertSame('twelvedata', $usdPln->refresh()->provider_code);
        $this->assertSame('twelvedata', $stock->refresh()->provider_code);

        $migration->down();

        $this->assertSame(['twelvedata', 'fx'], [$eurUsd->refresh()->provider_code, $eurUsd->session]);
    }

    #[Test]
    public function the_catalog_and_the_migration_agree_on_the_covered_pairs(): void
    {
        $catalog = collect(AssetCatalog::assets())->where('provider_code', 'forexlab');
        $catalog->each(fn (array $row) => Asset::factory()->state(['symbol' => $row['symbol'], 'provider_code' => 'twelvedata', 'provider_symbol' => $row['symbol'], 'session' => 'fx'])->create());

        (require database_path('migrations/2026_12_26_120000_move_forex_pairs_to_forex_lab.php'))->up();

        $this->assertCount(40, $catalog);
        $this->assertEquals(
            $catalog->pluck('session', 'symbol')->sortKeys()->all(),
            Asset::query()->where('provider_code', 'forexlab')->pluck('session', 'symbol')->sortKeys()->all(),
        );
    }

    #[Test]
    public function the_catalog_has_no_forex_pair_without_prices(): void
    {
        $forex = collect(AssetCatalog::assets())->where('category', 'forex');

        $this->assertSame(['forexlab', 'reaforex'], $forex->pluck('provider_code')->unique()->sort()->values()->all());
        $this->assertNotContains(null, $forex->pluck('session')->all());
    }

    #[Test]
    public function removing_the_pairs_without_prices_keeps_traded_ones_and_everything_else(): void
    {
        $traded = $this->openPosition(User::factory()->withDemoWallet()->create())->asset;
        $traded->update(['symbol' => 'USD/SGD', 'provider_code' => 'twelvedata', 'provider_symbol' => 'USD/SGD']);
        $untraded = Asset::factory()->state(['symbol' => 'USD/PLN', 'provider_code' => 'twelvedata', 'provider_symbol' => 'USD/PLN'])->withQuote('3.6000000000')->create();
        $otc = Asset::factory()->state(['symbol' => 'USD/PLN (OTC)', 'provider_code' => 'reaforex', 'provider_symbol' => 'USDPLN-OTC'])->create();
        $stock = Asset::factory()->state(['symbol' => 'AAPL', 'provider_code' => 'twelvedata', 'provider_symbol' => 'AAPL'])->create();

        (require database_path('migrations/2026_12_28_032121_remove_view_only_forex_pairs.php'))->up();

        $this->assertNull($untraded->fresh());
        $this->assertFalse($traded->fresh()->is_active);
        $this->assertNull(TradingPosition::query()->firstOrFail()->result, 'An open trade still settles.');
        $this->assertNotNull($otc->fresh());
        $this->assertNotNull($stock->fresh());
    }

    #[Test]
    public function the_forex_list_starts_with_the_main_pairs_each_followed_by_its_otc_version(): void
    {
        $this->seed(DatabaseSeeder::class);

        $symbols = $this->actingAs(User::factory()->create())->getJson('/api/v1/assets?category=forex&per_page=300')->assertOk()->json('data.*.symbol');

        $this->assertSame([
            'EUR/USD', 'EUR/USD (OTC)', 'GBP/USD', 'GBP/USD (OTC)', 'AUD/USD', 'AUD/USD (OTC)', 'USD/JPY', 'USD/JPY (OTC)',
            'USD/BRL (OTC)', 'EUR/GBP', 'EUR/GBP (OTC)', 'EUR/BRL', 'EUR/BRL (OTC)',
        ], array_slice($symbols, 0, 13));

        foreach ($symbols as $index => $symbol) {
            if (str_ends_with($symbol, ' (OTC)') && in_array(substr($symbol, 0, -6), $symbols, true)) {
                $this->assertSame(substr($symbol, 0, -6), $symbols[$index - 1], "{$symbol} sits right below its market pair.");
            }
        }

        $this->assertSame('USD/SGD (OTC)', collect($symbols)->slice(13)->first(fn (string $symbol): bool => ! in_array(substr($symbol, 0, -6), $symbols, true) && str_ends_with($symbol, ' (OTC)')));
        $this->assertCount(102, $symbols);
    }

    #[Test]
    public function the_migration_renames_the_otc_pairs_and_orders_the_running_catalog(): void
    {
        $migration = require database_path('migrations/2026_12_28_032507_add_sort_to_assets.php');
        $migration->down();
        foreach (['NZD/USD', 'GBP/USD', 'EUR/USD'] as $pair) {
            Asset::factory()->state(['symbol' => $pair, 'provider_code' => 'forexlab', 'provider_symbol' => $pair])->create();
        }
        foreach (['USD/SGD OTC', 'GBP/USD OTC', 'EUR/USD OTC'] as $symbol) {
            Asset::factory()->state(['symbol' => $symbol, 'provider_code' => 'reaforex', 'provider_symbol' => str_replace(['/', ' '], ['', '-'], $symbol)])->create();
        }

        $migration->up();

        $this->assertSame(
            ['EUR/USD', 'EUR/USD (OTC)', 'GBP/USD', 'GBP/USD (OTC)', 'NZD/USD', 'USD/SGD (OTC)'],
            Asset::query()->orderBy('sort')->pluck('symbol')->all(),
        );
    }

    #[Test]
    public function removing_the_market_usd_brl_keeps_its_otc_version(): void
    {
        $usdBrl = Asset::factory()->state(['symbol' => 'USD/BRL', 'provider_code' => 'forexlab', 'provider_symbol' => 'USD/BRL'])->withQuote('5.6800000000')->create();
        $otc = Asset::factory()->state(['symbol' => 'USD/BRL (OTC)', 'provider_code' => 'reaforex', 'provider_symbol' => 'USDBRL-OTC'])->create();

        (require database_path('migrations/2026_12_28_130117_remove_usd_brl_market_pair.php'))->up();

        $this->assertNull($usdBrl->fresh());
        $this->assertNotNull($otc->fresh());
        $this->assertNotContains('USD/BRL', collect(AssetCatalog::assets())->pluck('symbol'));
    }

    #[Test]
    public function removing_the_try_thb_hkd_and_dkk_pairs_keeps_traded_ones_and_the_rest(): void
    {
        $traded = $this->openPosition(User::factory()->withDemoWallet()->create())->asset;
        $traded->update(['symbol' => 'USD/THB', 'provider_symbol' => 'USD/THB']);
        $usdTry = Asset::factory()->state(['symbol' => 'USD/TRY', 'provider_code' => 'forexlab', 'provider_symbol' => 'USD/TRY'])->withQuote('34.0000000000')->create();
        $usdHkd = Asset::factory()->state(['symbol' => 'USD/HKD (OTC)', 'provider_code' => 'reaforex', 'provider_symbol' => 'USDHKD-OTC'])->create();
        $eurHkd = Asset::factory()->state(['symbol' => 'EUR/HKD (OTC)', 'provider_code' => 'reaforex', 'provider_symbol' => 'EURHKD-OTC'])->create();

        (require database_path('migrations/2026_12_28_132008_remove_try_thb_hkd_dkk_pairs.php'))->up();

        $this->assertNull($usdTry->fresh());
        $this->assertNull($usdHkd->fresh());
        $this->assertFalse($traded->fresh()->is_active);
        $this->assertNotNull($eurHkd->fresh());
        $this->assertSame([], collect(AssetCatalog::assets())->pluck('symbol')->intersect(['USD/TRY', 'USD/TRY (OTC)', 'USD/THB', 'USD/THB (OTC)', 'USD/HKD (OTC)', 'EUR/DKK (OTC)'])->values()->all());
    }
}
