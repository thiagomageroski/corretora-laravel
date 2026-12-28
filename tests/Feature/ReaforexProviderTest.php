<?php

namespace Tests\Feature;

use App\Domain\Market\Contracts\StreamingProvider;
use App\Domain\Market\ProviderRegistry;
use App\Domain\Market\Providers\ReaforexProvider;
use App\Domain\Market\ProviderUnavailable;
use App\Domain\Trading\SettlePosition;
use App\Enums\CandleInterval;
use App\Enums\QuoteDelivery;
use App\Enums\TradeResult;
use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\TradingPosition;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class ReaforexProviderTest extends TestCase
{
    use RefreshDatabase;

    private const NOW_MS = 1_798_413_017_500;

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake();
        Http::preventStrayRequests();
        config(['market.providers.reaforex.api_key' => 'rfx_test']);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function row(array $overrides = []): array
    {
        return [
            'instrument' => 'EURUSD-OTC', 'price' => '1.06947', 'open_24h' => '1.06900', 'high_24h' => '1.07010', 'low_24h' => '1.06810',
            'timestamp' => self::NOW_MS, 'status' => 'live', 'source_type' => 'synthetic', ...$overrides,
        ];
    }

    private function otcAsset(): Asset
    {
        return Asset::factory()->withQuote('1.06947')->create(['symbol' => 'EUR/USD (OTC)', 'provider_code' => 'reaforex', 'provider_symbol' => 'EURUSD-OTC', 'price_basis' => 'USD']);
    }

    /**
     * @return array<string, mixed>
     */
    private function order(Asset $asset, string $environment): array
    {
        return ['asset_id' => $asset->id, 'direction' => 'call', 'stake_cents' => 5_000, 'duration_seconds' => 60, 'idempotency_key' => (string) Str::uuid(), 'environment' => $environment];
    }

    #[Test]
    public function quotes_carry_the_key_and_leave_paused_prices_out(): void
    {
        Http::fake(['*/api/v1/forex/quotes*' => Http::response(['quotes' => [$this->row(), $this->row(['instrument' => 'GBPUSD-OTC', 'status' => 'paused'])]])]);

        $quotes = app(ReaforexProvider::class)->fetchQuotes(['EURUSD-OTC', 'GBPUSD-OTC']);

        $this->assertCount(1, $quotes);
        $this->assertSame('1.06947', $quotes[0]->price);
        $this->assertSame(self::NOW_MS, $quotes[0]->sourceAt->getTimestampMs());
        Http::assertSent(fn (Request $request): bool => $request->hasHeader('X-API-Key', 'rfx_test') && $request['instruments'] === 'EURUSD-OTC,GBPUSD-OTC');
    }

    #[Test]
    public function candles_are_requested_in_milliseconds_and_kept_in_order(): void
    {
        $candle = fn (int $time): array => ['time' => $time, 'open' => '1.1', 'high' => '1.3', 'low' => '1.0', 'close' => '1.2', 'volume' => null];
        Http::fake(['*/api/v1/forex/candles/EURUSD-OTC*' => Http::response(['candles' => [$candle(1_798_412_940_000), $candle(1_798_413_000_000)]])]);

        $candles = app(ReaforexProvider::class)->fetchCandles('EURUSD-OTC', CandleInterval::OneMinute, 2, CarbonImmutable::createFromTimestampUTC(1_798_413_060));

        $this->assertSame([1_798_412_940, 1_798_413_000], array_map(fn ($candle) => $candle->openTime->getTimestamp(), $candles));
        $this->assertSame('1.2', $candles[1]->close);
        $this->assertNull($candles[1]->volume);
        Http::assertSent(fn (Request $request): bool => $request['tf'] === '1m' && (int) $request['before'] === 1_798_413_060_000 && (int) $request['limit'] === 2);
    }

    #[Test]
    public function stream_messages_become_quotes_and_the_rest_is_ignored(): void
    {
        $provider = app(ReaforexProvider::class);

        $quote = $provider->parseStreamMessage((string) json_encode(['type' => 'quote', ...$this->row()]));

        $this->assertInstanceOf(StreamingProvider::class, $provider);
        $this->assertSame('EURUSD-OTC', $quote?->providerSymbol);
        $this->assertSame(QuoteDelivery::Stream, $quote->delivery);
        $this->assertNull($provider->parseStreamMessage((string) json_encode(['type' => 'quote', ...$this->row(['status' => 'paused'])])));
        $this->assertNull($provider->parseStreamMessage('{"type":"heartbeat"}'));
        $this->assertNull($provider->parseStreamMessage('not json'));
        $this->assertSame('ws://127.0.0.1:8787/ws/v1/forex?instruments=EURUSD-OTC,USDJPY-OTC', $provider->streamUrl(['EURUSD-OTC', 'USDJPY-OTC']));
        $this->assertSame(['X-API-Key' => 'rfx_test'], $provider->streamHeaders());
    }

    #[Test]
    public function without_a_key_or_with_the_service_down_it_reports_itself_unavailable(): void
    {
        Http::fake(['*' => Http::response(['error' => ['code' => 'STARTING']], 503)]);
        $provider = app(ReaforexProvider::class);

        try {
            $provider->fetchQuotes(['EURUSD-OTC']);
            $this->fail('A failed response must not pass as data.');
        } catch (ProviderUnavailable) {
            Http::assertSentCount(2);
        }

        config(['market.providers.reaforex.api_key' => null]);
        $this->assertFalse($provider->isConfigured());
        $this->artisan('market:stream', ['provider' => 'reaforex'])->assertFailed();
        $this->artisan('market:stream', ['provider' => 'twelvedata'])->assertFailed();
    }

    #[Test]
    public function a_demo_trade_waits_for_the_closing_price_and_settles_on_it(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $this->actingAs($user)->postJson('/api/v1/positions', $this->order($this->otcAsset(), 'demo'))->assertCreated();
        $position = TradingPosition::query()->firstOrFail();
        $expiresMs = $position->expires_at->getTimestampMs();

        Http::fake(['*/api/v1/forex/price-before/EURUSD-OTC*' => Http::sequence()
            ->push(['status' => 'pending'])
            ->push(['status' => 'ok', 'price' => '1.06948', 'timestamp' => $expiresMs - 500])]);

        $this->travelTo($position->expires_at->addSecond());
        app(SettlePosition::class)->handle($position->fresh());
        $this->assertNull($position->fresh()->result);

        app(SettlePosition::class)->handle($position->fresh());
        $settled = $position->fresh();
        $this->assertSame(TradeResult::Won, $settled->result);
        $this->assertSame('reaforex', $settled->entry_source);
        Http::assertSent(fn (Request $request): bool => (int) $request['at'] === $expiresMs);
    }

    #[Test]
    public function simulated_prices_do_not_take_real_money_unless_explicitly_allowed(): void
    {
        config(['platform.real_money_enabled' => true]);
        $user = User::factory()->withDemoWallet()->withRealAccount(20_000)->create();
        $asset = $this->otcAsset();

        $this->actingAs($user)->postJson('/api/v1/positions', $this->order($asset, 'real'))->assertUnprocessable()->assertJsonPath('code', 'demo_only_asset');
        $this->assertSame(20_000, $user->findRealWallet()->balance()->availableCents);
        $this->actingAs($user)->getJson('/api/v1/assets?q=OTC')->assertJsonPath('data.0.simulated', true)->assertJsonPath('data.0.real_money_allowed', false)->assertJsonPath('data.0.tradable', true);

        config(['market.providers.reaforex.allow_real_money' => true]);
        $this->actingAs($user)->postJson('/api/v1/positions', $this->order($asset, 'real'))->assertCreated();

        $this->assertTrue(app(ProviderRegistry::class)->allowsRealMoney('binance'));
        $this->assertFalse(app(ProviderRegistry::class)->isSimulated('binance'));
    }

    #[Test]
    public function the_migration_and_the_seeder_describe_the_same_otc_pairs(): void
    {
        $columns = ['symbol', 'name', 'provider_symbol', 'price_basis', 'session', 'payout_rate_bps'];
        $pairs = fn (): array => Asset::query()->where('provider_code', 'reaforex')->orderBy('symbol')->get($columns)->toArray();
        $migration = require database_path('migrations/2026_12_27_120000_add_otc_currency_pairs.php');

        AssetCategory::query()->create(['code' => 'forex', 'name' => 'Forex', 'sort' => 1]);
        $migration->up();
        $migration->up();
        $renaming = require database_path('migrations/2026_12_28_032507_add_sort_to_assets.php');
        $renaming->down();
        $renaming->up();
        (require database_path('migrations/2026_12_28_040330_drop_simulated_from_otc_pair_names.php'))->up();
        (require database_path('migrations/2026_12_28_132008_remove_try_thb_hkd_dkk_pairs.php'))->up();
        $migrated = $pairs();

        $migration->down();
        $this->assertSame([], $pairs());

        $this->seed(DatabaseSeeder::class);
        $this->assertCount(62, $migrated);
        $this->assertSame($migrated, $pairs());
        $this->assertSame('Dólar australiano / Dólar canadense', $migrated[0]['name']);
    }
}
