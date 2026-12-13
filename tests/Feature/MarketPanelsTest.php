<?php

namespace Tests\Feature;

use App\Enums\Environment;
use App\Enums\OrderStatus;
use App\Enums\TradeDirection;
use App\Enums\TradeResult;
use App\Models\Asset;
use App\Models\TradingOrder;
use App\Models\TradingPosition;
use App\Models\User;
use App\Models\Wallet;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

/**
 * Leaderboard and economic calendar behind the side panels.
 */
class MarketPanelsTest extends TestCase
{
    use RefreshDatabase;

    private const CALENDAR_URL = 'https://nfs.faireconomy.media/*';

    /**
     * A position already settled, written straight to the table.
     */
    private function settled(User $user, Wallet $wallet, int $stakeCents, int $returnedCents, ?CarbonImmutable $at = null): void
    {
        $asset = Asset::factory()->create();
        $at ??= CarbonImmutable::now('UTC')->subMinute();
        $order = TradingOrder::query()->create([
            'user_id' => $user->id, 'wallet_id' => $wallet->id, 'asset_id' => $asset->id, 'direction' => TradeDirection::Call,
            'stake_cents' => $stakeCents, 'duration_seconds' => 60, 'status' => OrderStatus::Accepted, 'idempotency_key' => (string) Str::uuid(),
        ]);

        TradingPosition::query()->create([
            'order_id' => $order->id, 'user_id' => $user->id, 'wallet_id' => $wallet->id, 'asset_id' => $asset->id,
            'direction' => TradeDirection::Call, 'stake_cents' => $stakeCents, 'payout_rate_bps' => 8500, 'rules_version' => 1,
            'entry_price' => '100', 'entry_source' => 'binance', 'entry_source_at' => $at->subMinute(), 'opened_at' => $at->subMinute(),
            'expires_at' => $at, 'close_price' => '101', 'close_source' => 'binance', 'close_source_at' => $at,
            'result' => $returnedCents > $stakeCents ? TradeResult::Won : ($returnedCents === $stakeCents ? TradeResult::Neutral : TradeResult::Lost),
            'returned_cents' => $returnedCents, 'settled_at' => $at,
        ]);
    }

    #[Test]
    public function the_leaderboard_ranks_real_profits_of_the_week_with_short_names(): void
    {
        $ana = User::factory()->withDemoWallet()->withRealAccount()->create(['first_name' => 'Ana', 'last_name' => 'Souza']);
        $bruno = User::factory()->withRealAccount()->create(['first_name' => 'Bruno', 'last_name' => 'Lima']);
        $carla = User::factory()->withRealAccount()->create(['first_name' => 'Carla', 'last_name' => 'Dias']);
        $viewer = User::factory()->withRealAccount()->create();
        $this->actingAs($carla)->patchJson('/api/v1/account/preferences', ['show_on_leaderboard' => false])->assertOk();

        $this->settled($ana, $ana->findRealWallet(), 10_000, 18_500);
        $this->settled($ana, $ana->findRealWallet(), 10_000, 0);
        $this->settled($bruno, $bruno->findRealWallet(), 20_000, 37_000);
        $this->settled($carla, $carla->findRealWallet(), 1_000, 1_850);
        $this->settled($viewer, $viewer->findRealWallet(), 5_000, 0);
        // Demo profits and last month's do not count here.
        $this->settled($ana, $ana->demoWallet(), 100_000, 185_000);
        $this->settled($bruno, $bruno->findRealWallet(), 100_000, 185_000, CarbonImmutable::now('America/Sao_Paulo')->startOfWeek(CarbonImmutable::MONDAY)->subDay()->utc());

        $this->actingAs($viewer)->getJson('/api/v1/leaderboard?period=week&account=real')
            ->assertOk()
            ->assertJsonCount(2, 'leaders')
            ->assertJsonPath('leaders.0.name', 'Bruno L.')
            ->assertJsonPath('leaders.0.profit_cents', 17_000)
            ->assertJsonPath('leaders.1.name', 'Trader anônimo')
            ->assertJsonPath('leaders.1.profit_cents', 850)
            ->assertJsonPath('me.rank', null)
            ->assertJsonPath('me.profit_cents', -5_000)
            ->assertJsonMissingPath('leaders.0.user_id');

        $this->actingAs($ana)->getJson('/api/v1/leaderboard?period=week&account=demo')
            ->assertJsonPath('leaders.0.name', 'Ana S.')
            ->assertJsonPath('leaders.0.is_me', true)
            ->assertJsonPath('me.rank', 1);

        $this->actingAs($viewer)->getJson('/api/v1/leaderboard?period=year')->assertUnprocessable();
    }

    #[Test]
    public function the_calendar_comes_from_the_feed_and_is_kept_when_the_feed_fails(): void
    {
        Http::preventStrayRequests();
        Http::fakeSequence(self::CALENDAR_URL)
            ->push([
                ['title' => 'Non-Farm Employment Change', 'country' => 'USD', 'date' => '2026-12-11T08:30:00-05:00', 'impact' => 'High', 'forecast' => '150K', 'previous' => '119K'],
                ['title' => 'German Factory Orders m/m', 'country' => 'EUR', 'date' => '2026-12-07T02:00:00-05:00', 'impact' => 'Low', 'forecast' => '', 'previous' => '4.4%'],
                ['title' => 'broken row'],
            ])
            ->push('Too many requests', 429);
        $user = User::factory()->create();

        $this->actingAs($user)->getJson('/api/v1/market/calendar')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonCount(2, 'events')
            ->assertJsonPath('events.0.title', 'German Factory Orders m/m')
            ->assertJsonPath('events.0.forecast', null)
            ->assertJsonPath('events.1.at', '2026-12-11T13:30:00Z')
            ->assertJsonPath('events.1.impact', 3)
            ->assertJsonPath('events.1.currency', 'USD');

        // Read once every few minutes: a second request is answered from the copy.
        $this->actingAs($user)->getJson('/api/v1/market/calendar')->assertJsonPath('status', 'ok');
        Http::assertSentCount(1);

        Cache::forget('economic-calendar:fresh');
        $this->actingAs($user)->getJson('/api/v1/market/calendar')->assertJsonPath('status', 'stale')->assertJsonCount(2, 'events');
    }

    #[Test]
    public function without_any_copy_the_calendar_says_it_is_unavailable(): void
    {
        Http::fake([self::CALENDAR_URL => Http::response('down', 503)]);

        $this->actingAs(User::factory()->create())->getJson('/api/v1/market/calendar')
            ->assertOk()
            ->assertJsonPath('status', 'unavailable')
            ->assertJsonCount(0, 'events');
    }

    #[Test]
    public function the_trading_history_filters_by_result(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $this->settled($user, $user->demoWallet(), 1_000, 1_850);
        $this->settled($user, $user->demoWallet(), 1_000, 0);
        $this->settled($user, $user->demoWallet(), 1_000, 0);

        $this->actingAs($user)->getJson('/api/v1/positions?status=closed&result=lost')->assertJsonCount(2, 'data')->assertJsonPath('meta.total', 2);
        $this->actingAs($user)->getJson('/api/v1/positions?status=closed&result=won')->assertJsonCount(1, 'data');
        $this->actingAs($user)->getJson('/api/v1/positions?status=closed&result=bogus')->assertUnprocessable();
    }

    #[Test]
    public function only_environments_with_a_wallet_can_be_chosen(): void
    {
        $user = User::factory()->withDemoWallet()->create();

        $this->actingAs($user)->putJson('/api/v1/wallet/environment', ['environment' => 'real'])
            ->assertUnprocessable()
            ->assertJsonPath('code', 'real_account_missing');
        $this->actingAs($user)->putJson('/api/v1/wallet/environment', ['environment' => 'tournament'])->assertUnprocessable()->assertJsonValidationErrors('environment');
        $this->actingAs($user)->getJson('/api/v1/wallet')->assertJsonPath('environment', Environment::Demo->value);
    }
}
