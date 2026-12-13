<?php

namespace Tests\Feature;

use App\Domain\Tournaments\TournamentService;
use App\Enums\Environment;
use App\Enums\LedgerEntryType;
use App\Enums\OrderStatus;
use App\Enums\TradeDirection;
use App\Enums\TradeResult;
use App\Models\Account;
use App\Models\Asset;
use App\Models\AuditLog;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use App\Models\TradingOrder;
use App\Models\TradingPosition;
use App\Models\User;
use App\Models\Wallet;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class TournamentTest extends TestCase
{
    use RefreshDatabase;

    private const REAL_BALANCE = 50_000;

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake();
        config(['platform.real_money_enabled' => true]);
    }

    private function join(User $user, Tournament $tournament): TournamentEntry
    {
        $this->actingAs($user)->postJson("/api/v1/tournaments/{$tournament->id}/join")->assertCreated();

        return TournamentEntry::query()->where('user_id', $user->id)->where('tournament_id', $tournament->id)->firstOrFail();
    }

    /**
     * A position opened at a given moment; without a return it is still open.
     */
    private function position(User $user, Wallet $wallet, CarbonImmutable $openedAt, int $stakeCents, ?int $returnedCents): TradingPosition
    {
        $asset = Asset::factory()->create();
        $order = TradingOrder::query()->create([
            'user_id' => $user->id, 'wallet_id' => $wallet->id, 'asset_id' => $asset->id, 'direction' => TradeDirection::Call,
            'stake_cents' => $stakeCents, 'duration_seconds' => 60, 'status' => OrderStatus::Accepted, 'idempotency_key' => (string) Str::uuid(),
        ]);
        $settled = $returnedCents === null ? [] : [
            'close_price' => '101', 'close_source' => 'binance', 'close_source_at' => $openedAt->addMinute(), 'settled_at' => $openedAt->addMinute(),
            'result' => $this->outcome($stakeCents, $returnedCents), 'returned_cents' => $returnedCents,
        ];

        return TradingPosition::query()->create([
            'order_id' => $order->id, 'user_id' => $user->id, 'wallet_id' => $wallet->id, 'asset_id' => $asset->id,
            'direction' => TradeDirection::Call, 'stake_cents' => $stakeCents, 'payout_rate_bps' => 8500, 'rules_version' => 1,
            'entry_price' => '100', 'entry_source' => 'binance', 'entry_source_at' => $openedAt, 'opened_at' => $openedAt,
            'expires_at' => $openedAt->addMinute(), ...$settled,
        ]);
    }

    private function outcome(int $stakeCents, int $returnedCents): TradeResult
    {
        return $returnedCents > $stakeCents ? TradeResult::Won : ($returnedCents === $stakeCents ? TradeResult::Neutral : TradeResult::Lost);
    }

    #[Test]
    public function entering_takes_the_fee_from_the_real_wallet_and_opens_no_other_account(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();
        $tournament = Tournament::factory()->withFee(500)->create();

        $this->join($user, $tournament);

        $this->assertSame(self::REAL_BALANCE - 500, $user->findRealWallet()->balance()->availableCents);
        $this->assertSame(0, Account::query()->where('environment', Environment::Tournament)->count());
        $this->assertDatabaseHas('wallet_transactions', ['type' => LedgerEntryType::TournamentFee->value, 'available_delta_cents' => -500]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'tournament.joined', 'actor_id' => $user->id]);

        // Entering does not switch accounts: there is no tournament balance to show.
        $this->actingAs($user)->getJson('/api/v1/wallet')->assertJsonPath('environment', 'demo');
    }

    #[Test]
    public function entering_twice_keeps_one_entry_and_charges_once(): void
    {
        $user = User::factory()->withRealAccount(self::REAL_BALANCE)->create();
        $tournament = Tournament::factory()->withFee(500)->create();

        $this->join($user, $tournament);
        $this->join($user, $tournament);

        $this->assertSame(1, TournamentEntry::query()->count());
        $this->assertSame(self::REAL_BALANCE - 500, $user->findRealWallet()->balance()->availableCents);
    }

    #[Test]
    public function entering_needs_an_active_real_account_real_money_and_enough_balance_for_the_fee(): void
    {
        $demoOnly = User::factory()->withDemoWallet()->create();
        $poor = User::factory()->withRealAccount(100)->create();
        $free = Tournament::factory()->create(['prize_pool_cents' => 0]);
        $paid = Tournament::factory()->withFee(500)->create();

        $this->actingAs($demoOnly)->postJson("/api/v1/tournaments/{$free->id}/join")->assertUnprocessable()->assertJsonPath('code', 'real_account_missing');
        $this->actingAs($poor)->postJson("/api/v1/tournaments/{$paid->id}/join")->assertUnprocessable()->assertJsonPath('code', 'insufficient_funds');

        config(['platform.real_money_enabled' => false]);
        $rich = User::factory()->withRealAccount(self::REAL_BALANCE)->create();
        $this->actingAs($rich)->postJson("/api/v1/tournaments/{$free->id}/join")->assertUnprocessable()->assertJsonPath('code', 'real_money_disabled');

        $this->assertDatabaseCount('tournament_entries', 0);
    }

    #[Test]
    public function a_minimum_real_balance_keeps_out_who_holds_less(): void
    {
        $tournament = Tournament::factory()->create(['min_balance_cents' => 10_000]);
        $short = User::factory()->withRealAccount(9_999)->create();
        $enough = User::factory()->withRealAccount(10_000)->create();

        $this->actingAs($short)->getJson("/api/v1/tournaments/{$tournament->id}")
            ->assertJsonPath('data.min_balance_cents', 10_000)
            ->assertJsonPath('data.real_balance_cents', 9_999);
        $this->actingAs($short)->postJson("/api/v1/tournaments/{$tournament->id}/join")->assertUnprocessable()->assertJsonPath('code', 'below_min_balance');
        $this->join($enough, $tournament);

        // The balance is only checked on entry: nothing is taken from it.
        $this->assertSame(10_000, $enough->findRealWallet()->balance()->availableCents);
        $this->assertSame([$enough->id], $tournament->entries()->pluck('user_id')->all());
        $this->actingAs($enough)->getJson("/api/v1/tournaments/{$tournament->id}")->assertJsonPath('data.real_balance_cents', null);
    }

    #[Test]
    public function entries_stop_at_the_participant_limit_and_after_the_end(): void
    {
        $tournament = Tournament::factory()->create(['max_participants' => 2]);
        $this->join(User::factory()->withRealAccount()->create(), $tournament);
        $this->join(User::factory()->withRealAccount()->create(), $tournament);

        $this->actingAs(User::factory()->withRealAccount()->create())->postJson("/api/v1/tournaments/{$tournament->id}/join")->assertJsonPath('code', 'tournament_full');

        $ended = Tournament::factory()->ended()->create();
        $this->actingAs(User::factory()->withRealAccount()->create())->postJson("/api/v1/tournaments/{$ended->id}/join")->assertJsonPath('code', 'registration_closed');
    }

    #[Test]
    public function orders_no_longer_name_a_tournament_account(): void
    {
        $user = User::factory()->withRealAccount(self::REAL_BALANCE)->create();
        $asset = Asset::factory()->withQuote()->create();

        $this->actingAs($user)->postJson('/api/v1/positions', [
            'asset_id' => $asset->id, 'direction' => 'call', 'stake_cents' => 5_000, 'duration_seconds' => 60,
            'idempotency_key' => (string) Str::uuid(), 'environment' => 'tournament',
        ])->assertUnprocessable()->assertJsonValidationErrors('environment');
    }

    #[Test]
    public function the_ranking_counts_real_trades_opened_after_entering_and_before_the_end(): void
    {
        $tournament = Tournament::factory()->create(['starts_at' => now()->subHours(2), 'prize_pool_cents' => 100_000, 'prize_distribution_bps' => [6_000, 4_000]]);
        [$ana, $bruno, $idle] = User::factory()->count(3)->withDemoWallet()->withRealAccount()->create()->all();
        $now = CarbonImmutable::now('UTC');

        $this->travelTo($now->subMinutes(30));
        foreach ([$ana, $bruno, $idle] as $user) {
            $this->join($user, $tournament);
        }
        $this->travelBack();

        // Counted: real trades opened after entering.
        $this->position($ana, $ana->findRealWallet(), $now->subMinutes(20), 10_000, 18_500);
        $this->position($ana, $ana->findRealWallet(), $now->subMinutes(15), 5_000, 0);
        $this->position($bruno, $bruno->findRealWallet(), $now->subMinutes(20), 2_000, 2_000);
        // Not counted: before entering, on the demo account.
        $this->position($bruno, $bruno->findRealWallet(), $now->subMinutes(45), 100_000, 185_000);
        $this->position($bruno, $bruno->demoWallet(), $now->subMinutes(20), 100_000, 185_000);

        $this->actingAs($bruno)->getJson("/api/v1/tournaments/{$tournament->id}")
            ->assertJsonPath('data.ranking.0.name', "{$ana->first_name} ".mb_substr($ana->last_name, 0, 1).'.')
            ->assertJsonPath('data.ranking.0.profit_cents', 3_500)
            ->assertJsonPath('data.ranking.1.is_me', true)
            ->assertJsonPath('data.me.rank', 2)
            ->assertJsonPath('data.me.profit_cents', 0)
            ->assertJsonPath('data.me.trades', 1);

        $tournament->update(['ends_at' => $now->subMinute()]);
        // Not counted either: after the end.
        $this->position($idle, $idle->findRealWallet(), $now->subSeconds(30), 100_000, 185_000);
        $open = $this->position($bruno, $bruno->findRealWallet(), $now->subMinutes(5), 1_000, null);

        $this->assertFalse(app(TournamentService::class)->finalize($tournament->fresh()), 'waits for open real trades');

        $open->update(['result' => TradeResult::Won, 'returned_cents' => 1_850, 'settled_at' => now(), 'close_price' => '101', 'close_source' => 'binance', 'close_source_at' => now()]);
        $this->artisan('tournaments:finalize')->assertSuccessful();
        $this->artisan('tournaments:finalize')->assertSuccessful();

        $entries = TournamentEntry::query()->orderBy('final_rank')->get();
        $this->assertSame([$ana->id, $bruno->id, $idle->id], $entries->pluck('user_id')->all());
        $this->assertSame([3_500, 850, 0], $entries->pluck('final_profit_cents')->all());
        $this->assertSame([60_000, 40_000, 0], $entries->pluck('prize_cents')->all());
        $this->assertSame(60_000, $ana->findRealWallet()->balance()->availableCents);
        $this->assertSame(40_000, $bruno->findRealWallet()->balance()->availableCents);
        $this->assertSame(0, $idle->findRealWallet()->balance()->availableCents);
        $this->assertSame(1, AuditLog::query()->where('action', 'tournament.finalized')->count());

        $this->actingAs($ana)->getJson("/api/v1/tournaments/{$tournament->id}")
            ->assertJsonPath('data.status', Tournament::STATUS_FINISHED)
            ->assertJsonPath('data.me.rank', 1)
            ->assertJsonPath('data.ranking.0.is_me', true)
            ->assertJsonPath('data.ranking.0.profit_cents', 3_500)
            ->assertJsonPath('data.ranking.0.prize_cents', 60_000);
    }

    #[Test]
    public function canceling_returns_every_entry_fee(): void
    {
        $admin = User::factory()->admin()->create();
        $tournament = Tournament::factory()->withFee(1_000)->create();
        $users = User::factory()->count(2)->withRealAccount(self::REAL_BALANCE)->create();
        $users->each(fn (User $user) => $this->join($user, $tournament));

        $this->actingAs($admin)->withSession(['auth.password_confirmed_at' => time()])
            ->post("/admin/torneios/{$tournament->id}/cancelar", ['reason' => 'Falha no provedor de preços'])
            ->assertSessionHas('status');

        $this->assertNotNull($tournament->fresh()->canceled_at);
        $users->each(fn (User $user) => $this->assertSame(self::REAL_BALANCE, $user->findRealWallet()->balance()->availableCents));

        $this->actingAs($admin)->withSession(['auth.password_confirmed_at' => time()])
            ->post("/admin/torneios/{$tournament->id}/cancelar", ['reason' => 'Segunda vez'])
            ->assertSessionHas('error');
        $this->assertDatabaseCount('wallet_transactions', 2 + 2 + 2);
    }

    #[Test]
    public function administrators_create_tournaments_and_cannot_change_the_rules_after_entries(): void
    {
        $admin = User::factory()->admin()->create();
        $payload = [
            'title' => 'Torneio de fim de semana',
            'description' => null,
            'starts_at' => now()->addHour()->toIso8601ZuluString(),
            'ends_at' => now()->addDays(2)->toIso8601ZuluString(),
            'entry_fee_cents' => 200,
            'min_balance_cents' => 10_000,
            'prize_pool_cents' => 80_000,
            'prize_distribution_bps' => [5_000, 3_000, 2_000],
            'max_participants' => null,
        ];
        $asAdmin = fn () => $this->actingAs($admin)->withSession(['auth.password_confirmed_at' => time()]);

        $asAdmin()->post('/admin/torneios', [...$payload, 'prize_distribution_bps' => [8_000, 3_000]])->assertSessionHasErrors('prize_distribution_bps');
        $asAdmin()->post('/admin/torneios', [...$payload, 'prize_distribution_bps' => [2_000, 5_000]])->assertSessionHasErrors('prize_distribution_bps');
        $asAdmin()->post('/admin/torneios', $payload)->assertSessionHas('status');

        $tournament = Tournament::query()->firstOrFail();
        $this->assertSame([5_000, 3_000, 2_000], $tournament->prize_distribution_bps);
        $this->assertSame([40_000, 24_000, 16_000], $tournament->prizes());

        $this->join(User::factory()->withRealAccount(self::REAL_BALANCE)->create(), $tournament);

        $asAdmin()->put("/admin/torneios/{$tournament->id}", [...$payload, 'entry_fee_cents' => 100])->assertSessionHasErrors('entry_fee_cents');
        $asAdmin()->put("/admin/torneios/{$tournament->id}", [...$payload, 'starts_at' => $tournament->starts_at->toIso8601ZuluString(), 'title' => 'Novo nome', 'prize_pool_cents' => 90_000])->assertSessionHas('status');
        $this->assertSame('Novo nome', $tournament->fresh()->title);
        $this->assertDatabaseHas('audit_logs', ['action' => 'admin.tournament_updated', 'actor_id' => $admin->id]);
    }
}
