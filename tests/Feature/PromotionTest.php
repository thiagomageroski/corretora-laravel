<?php

namespace Tests\Feature;

use App\Actions\Fortify\CreateNewUser;
use App\Domain\Payments\Data\ProviderTransaction;
use App\Domain\Payments\DepositService;
use App\Domain\Promotions\LoyaltyCoupons;
use App\Domain\Tournaments\TournamentRejected;
use App\Domain\Tournaments\TournamentService;
use App\Domain\Trading\OpenPosition;
use App\Domain\Trading\SettlePosition;
use App\Enums\Environment;
use App\Enums\LedgerEntryType;
use App\Enums\TradeDirection;
use App\Models\Asset;
use App\Models\BonusGrant;
use App\Models\Deposit;
use App\Models\Promotion;
use App\Models\Tournament;
use App\Models\TradingPosition;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class PromotionTest extends TestCase
{
    use RefreshDatabase;

    private const RECEIVE_URL = 'https://app.amplopay.com/api/v1/gateway/pix/receive';

    private int $charges = 0;

    /** The close the fake exchange reports next, and the minute it belongs to. */
    private string $close = '101';

    private int $klineOpenMs = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake();

        config([
            'platform.real_money_enabled' => true,
            'platform.real.auto_approve_withdrawal_max_cents' => 0,
            'services.amplopay.public_key' => 'pk_test',
            'services.amplopay.secret_key' => 'sk_test',
            'app.url' => 'https://broker.example',
        ]);

        Http::fake([self::RECEIVE_URL => fn () => Http::response([
            'transactionId' => 'tx_'.++$this->charges,
            'status' => 'OK',
            'transactionStatus' => 'PENDING',
            'webhookToken' => 'tok',
            'pix' => ['code' => '000201-test', 'image' => null, 'base64' => '', 'expiresAt' => now()->addMinutes(30)->toIso8601ZuluString()],
        ]), '*/api/v3/klines*' => fn () => Http::response([[$this->klineOpenMs, $this->close, $this->close, $this->close, $this->close, '0.5', $this->klineOpenMs + 999, '1', 3, '0.1', '0.1', '0']])]);
    }

    private function requestDeposit(User $user, int $amountCents, ?string $coupon): TestResponse
    {
        return $this->actingAs($user)->postJson('/api/v1/deposits', [
            'amount_cents' => $amountCents,
            'idempotency_key' => (string) Str::uuid(),
            'cpf' => $user->document_number,
            'accept_terms' => true,
            'coupon' => $coupon,
        ]);
    }

    /**
     * A deposit with a coupon, paid and credited.
     */
    private function paidDeposit(User $user, int $amountCents, string $coupon): Deposit
    {
        $this->requestDeposit($user, $amountCents, $coupon)->assertCreated();
        $deposit = Deposit::query()->latest('id')->firstOrFail();

        return app(DepositService::class)->confirmManually($deposit, User::factory()->admin()->create()->id, 'Pago no painel do provedor');
    }

    private function open(User $user, int $stakeCents): TradingPosition
    {
        $asset = Asset::factory()->withQuote('100')->create();

        return app(OpenPosition::class)->handle($user, $asset->load('quote'), TradeDirection::Call, $stakeCents, 60, (string) Str::uuid(), Environment::Real);
    }

    private function settle(TradingPosition $position, bool $win): void
    {
        $this->close = $win ? '101' : '99';
        $this->klineOpenMs = $position->expires_at->getTimestampMs() - 1000;

        app(SettlePosition::class)->handle($position, now('UTC')->addMinutes(2)->toImmutable());
    }

    private function withdraw(User $user, int $amountCents): TestResponse
    {
        return $this->actingAs($user)->postJson('/api/v1/withdrawals', [
            'amount_cents' => $amountCents,
            'pix_key_type' => 'email',
            'pix_key' => 'ana@example.com',
            'password' => 'password',
            'idempotency_key' => (string) Str::uuid(),
        ]);
    }

    private function available(User $user): int
    {
        return $user->findRealWallet()->balance()->availableCents;
    }

    #[Test]
    public function the_bonus_is_credited_only_when_the_deposit_is_and_asks_ten_times_deposit_plus_bonus(): void
    {
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'DOBRO', 'bonus_bps' => 10_000, 'max_bonus_cents' => 30_000]);

        $this->requestDeposit($user, 50_000, ' dobro ')->assertCreated()->assertJsonPath('data.coupon', 'DOBRO')->assertJsonPath('data.bonus_cents', 30_000);
        $this->assertSame(0, $this->available($user));
        $this->assertDatabaseCount('bonus_grants', 0);

        app(DepositService::class)->confirmManually(Deposit::query()->firstOrFail(), User::factory()->admin()->create()->id, 'Pago no painel do provedor');

        $this->assertSame(80_000, $this->available($user));
        $grant = BonusGrant::query()->firstOrFail();
        $this->assertSame(30_000, $grant->bonus_cents);
        $this->assertSame(30_000, $grant->balance_cents);
        $this->assertSame(50_000, $grant->deposit_cents);
        // 10 x (R$ 500 deposited + R$ 300 of bonus).
        $this->assertSame(800_000, $grant->required_turnover_cents);
        $this->assertSame(BonusGrant::STATUS_ACTIVE, $grant->status);
        $this->assertDatabaseHas('wallet_transactions', ['type' => LedgerEntryType::BonusCredit->value, 'available_delta_cents' => 30_000]);
    }

    #[Test]
    public function unusable_coupons_are_refused_before_the_charge_is_created(): void
    {
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->expired()->create(['code' => 'VELHO']);
        Promotion::factory()->create(['code' => 'MINIMO', 'min_deposit_cents' => 10_000]);
        Promotion::factory()->create(['code' => 'ESGOTADO', 'max_redemptions' => 1]);
        Promotion::factory()->create(['code' => 'DOOUTRO', 'user_id' => User::factory()->create()->id, 'tier' => 'welcome', 'is_public' => false]);
        $this->paidDeposit(User::factory()->withRealAccount()->create(), 5_000, 'ESGOTADO');

        $this->requestDeposit($user, 5_000, 'NAOEXISTE')->assertUnprocessable()->assertJsonPath('code', 'coupon_not_found');
        $this->requestDeposit($user, 5_000, 'DOOUTRO')->assertJsonPath('code', 'coupon_not_found');
        $this->requestDeposit($user, 5_000, 'VELHO')->assertJsonPath('code', 'coupon_expired');
        $this->requestDeposit($user, 5_000, 'MINIMO')->assertJsonPath('code', 'deposit_below_minimum');
        $this->requestDeposit($user, 5_000, 'ESGOTADO')->assertJsonPath('code', 'coupon_exhausted');
        $this->assertSame(0, $user->deposits()->count());
    }

    #[Test]
    public function several_bonuses_can_run_at_once_but_each_coupon_is_used_once(): void
    {
        $user = User::factory()->withRealAccount()->create(['created_at' => now()->subDays(40)]);
        Promotion::factory()->create(['code' => 'PRIMEIRO']);
        Promotion::factory()->create(['code' => 'SEGUNDO']);
        Promotion::factory()->create(['code' => 'TERCEIRO']);
        $this->actingAs($user)->getJson('/api/v1/promotions/waiting')->assertExactJson(['count' => 3]);

        $this->paidDeposit($user, 5_000, 'PRIMEIRO');
        $this->paidDeposit($user, 5_000, 'SEGUNDO');
        $this->assertSame(2, BonusGrant::query()->where('status', BonusGrant::STATUS_ACTIVE)->count());

        $this->requestDeposit($user, 5_000, 'PRIMEIRO')->assertJsonPath('code', 'coupon_already_used');

        // A coupon waiting on an unpaid PIX cannot go into a second charge.
        $this->requestDeposit($user, 5_000, 'TERCEIRO')->assertCreated();
        $this->requestDeposit($user, 5_000, 'TERCEIRO')->assertJsonPath('code', 'coupon_reserved');

        // Used and reserved coupons no longer light up the badge on the rail.
        $this->actingAs($user)->getJson('/api/v1/promotions/waiting')->assertExactJson(['count' => 0]);
        $this->actingAs($user)->get('/negociar')->assertInertia(fn (AssertableInertia $page) => $page->where('couponsWaiting', 0));

        $this->actingAs($user)->getJson('/api/v1/promotions')
            ->assertJsonCount(2, 'active')
            ->assertJsonPath('coupons.0.code', 'TERCEIRO')
            ->assertJsonPath('coupons.0.reserved', true);
    }

    #[Test]
    public function trades_spend_real_money_first_and_only_real_money_can_be_withdrawn(): void
    {
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'CEM', 'bonus_bps' => 10_000]);
        $this->paidDeposit($user, 10_000, 'CEM');

        // R$ 100 real and R$ 100 of bonus: only the real part leaves.
        $this->withdraw($user, 10_001)->assertUnprocessable()->assertJsonPath('code', 'bonus_locked');

        // R$ 150 stake: R$ 100 real, R$ 50 from the bonus.
        $position = $this->open($user, 15_000);
        $this->assertDatabaseHas('position_bonus_allocations', ['position_id' => $position->id, 'stake_cents' => 5_000]);
        $this->assertSame(5_000, BonusGrant::query()->value('balance_cents'));

        // Won at 85%: R$ 92,50 goes back to the bonus, R$ 185 is real money.
        $this->settle($position, win: true);
        $grant = BonusGrant::query()->firstOrFail();
        $this->assertSame(14_250, $grant->balance_cents);
        $this->assertSame(15_000, $grant->turnover_cents);
        $this->assertSame(32_750, $this->available($user));

        $this->withdraw($user, 18_501)->assertJsonPath('code', 'bonus_locked');
        $this->withdraw($user, 18_500)->assertCreated();
    }

    #[Test]
    public function reaching_the_volume_converts_at_most_the_bonus_amount(): void
    {
        config(['platform.bonus.rollover_multiplier' => 1]);
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'GIRO', 'bonus_bps' => 10_000]);
        $this->paidDeposit($user, 10_000, 'GIRO');
        $this->assertSame(20_000, BonusGrant::query()->value('required_turnover_cents'));

        $this->settle($this->open($user, 15_000), win: true);
        $this->actingAs($user)->getJson('/api/v1/promotions')->assertJsonPath('active.0.turnover_cents', 15_000)->assertJsonPath('active.0.balance_cents', 14_250);

        // Paid with real money; it completes the R$ 200 of volume.
        $this->settle($this->open($user, 5_000), win: false);

        $grant = BonusGrant::query()->firstOrFail();
        $this->assertSame(BonusGrant::STATUS_COMPLETED, $grant->status);
        $this->assertSame(10_000, $grant->converted_cents);
        $this->assertSame(0, $grant->balance_cents);
        // R$ 327,50 - R$ 50 lost - R$ 42,50 of bonus winnings above the bonus amount.
        $this->assertSame(23_500, $this->available($user));
        $this->assertDatabaseHas('wallet_transactions', ['type' => LedgerEntryType::BonusForfeit->value, 'available_delta_cents' => -4_250]);
        $this->withdraw($user, 23_500)->assertCreated();
    }

    #[Test]
    public function a_bonus_spent_entirely_closes_as_exhausted(): void
    {
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'ZERA', 'bonus_bps' => 10_000]);
        $this->paidDeposit($user, 5_000, 'ZERA');

        $this->settle($this->open($user, 10_000), win: false);

        $this->assertSame(BonusGrant::STATUS_EXHAUSTED, BonusGrant::query()->value('status'));
        $this->assertSame(0, $this->available($user));
    }

    #[Test]
    public function canceling_takes_back_the_bonus_balance_and_what_open_trades_return_to_it(): void
    {
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'CANCELA', 'bonus_bps' => 10_000]);
        $this->paidDeposit($user, 10_000, 'CANCELA');
        $grant = BonusGrant::query()->firstOrFail();
        $position = $this->open($user, 15_000);

        $this->actingAs(User::factory()->withRealAccount()->create())->postJson("/api/v1/bonuses/{$grant->id}/cancel")->assertNotFound();
        $this->actingAs($user)->postJson("/api/v1/bonuses/{$grant->id}/cancel")->assertOk();
        $this->actingAs($user)->postJson("/api/v1/bonuses/{$grant->id}/cancel")->assertUnprocessable()->assertJsonPath('code', 'not_active');
        $this->assertSame(0, $this->available($user));

        // The bonus part of the win (R$ 92,50) is taken back; the real part stays.
        $this->settle($position, win: true);

        $this->assertSame(18_500, $this->available($user));
        $this->assertSame(BonusGrant::STATUS_CANCELED, $grant->fresh()->status);
        $this->withdraw($user, 18_500)->assertCreated();
    }

    #[Test]
    public function a_reversed_deposit_takes_its_bonus_back(): void
    {
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'ESTORNO', 'bonus_bps' => 10_000]);
        $deposit = $this->paidDeposit($user, 10_000, 'ESTORNO');

        app(DepositService::class)->apply($deposit, new ProviderTransaction(
            id: (string) $deposit->provider_transaction_id,
            identifier: $deposit->public_id,
            status: 'REFUNDED',
            amountCents: 10_000,
            currency: 'BRL',
            payerDocument: null,
            paidAt: null,
            description: null,
        ));

        $this->assertSame(0, $this->available($user));
        $this->assertSame(BonusGrant::STATUS_REVERSED, BonusGrant::query()->value('status'));
    }

    #[Test]
    public function bonus_money_cannot_pay_a_tournament_fee(): void
    {
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'TORNEIO', 'bonus_bps' => 10_000]);
        $this->paidDeposit($user, 5_000, 'TORNEIO');
        $tournament = Tournament::factory()->create(['entry_fee_cents' => 7_500]);

        try {
            app(TournamentService::class)->join($user, $tournament);
            $this->fail('The fee was paid with bonus money.');
        } catch (TournamentRejected $rejected) {
            $this->assertSame('insufficient_funds', $rejected->reason);
        }

        $this->assertSame(10_000, $this->available($user));
        $this->assertSame(0, $tournament->entries()->count());
    }

    #[Test]
    public function bonus_money_does_not_count_for_a_tournament_minimum_balance(): void
    {
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'TORNEIO', 'bonus_bps' => 10_000]);
        $this->paidDeposit($user, 5_000, 'TORNEIO');
        $tournament = Tournament::factory()->create(['min_balance_cents' => 7_500]);

        try {
            app(TournamentService::class)->join($user, $tournament);
            $this->fail('Bonus money met the minimum balance.');
        } catch (TournamentRejected $rejected) {
            $this->assertSame('below_min_balance', $rejected->reason);
        }

        $this->assertSame(0, $tournament->entries()->count());
    }

    #[Test]
    public function every_new_client_gets_a_personal_welcome_coupon_for_thirty_days(): void
    {
        $user = app(CreateNewUser::class)->create([
            'first_name' => 'Ana',
            'last_name' => 'Souza',
            'email' => 'ana@example.com',
            'password' => 'Str0ng!Passw0rd#2026',
            'password_confirmation' => 'Str0ng!Passw0rd#2026',
            'accept_terms' => '1',
        ]);

        $coupon = Promotion::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame('welcome', $coupon->tier);
        $this->assertSame(5_000, $coupon->bonus_bps);
        $this->assertSame(1, $coupon->max_redemptions);
        $this->assertFalse($coupon->is_public);
        $this->assertTrue($coupon->ends_at->equalTo($user->created_at->toImmutable()->addDays(30)));
        $this->assertStringStartsWith('BEMVINDO50-', $coupon->code);

        // Issuing again changes nothing.
        app(LoyaltyCoupons::class)->issueEarned($user);
        $this->assertSame(1, Promotion::query()->where('user_id', $user->id)->count());

        $this->actingAs($user)->getJson('/api/v1/promotions')
            ->assertOk()
            ->assertJsonPath('coupons.0.code', $coupon->code)
            ->assertJsonPath('coupons.0.personal', true)
            ->assertJsonMissingPath('levels')
            ->assertJsonMissingPath('progress');
        $this->actingAs($user)->getJson('/api/v1/promotions/waiting')->assertOk()->assertExactJson(['count' => 1]);

        // Nobody else sees it, and it is gone from the list after 30 days.
        $this->actingAs(User::factory()->create())->getJson('/api/v1/promotions')->assertJsonMissing(['code' => $coupon->code]);
        $this->travel(31)->days();
        $this->actingAs($user)->getJson('/api/v1/promotions')->assertJsonCount(0, 'coupons')->assertJsonPath('expired.0.code', $coupon->code);
    }

    #[Test]
    public function a_client_registered_over_thirty_days_ago_gets_no_welcome_coupon(): void
    {
        $user = User::factory()->create(['created_at' => now()->subDays(31)]);

        app(LoyaltyCoupons::class)->issueEarned($user);

        $this->assertSame(0, Promotion::query()->where('user_id', $user->id)->count());
    }

    #[Test]
    public function higher_levels_give_bigger_coupons_as_the_client_deposits_and_trades(): void
    {
        config([
            'platform.bonus.levels.silver.deposited_cents' => 2_000,
            'platform.bonus.levels.silver.volume_cents' => 3_000,
            'platform.bonus.levels.gold.deposited_cents' => 50_000,
            'platform.bonus.levels.gold.volume_cents' => 3_000,
        ]);
        $user = User::factory()->withRealAccount()->create();
        Promotion::factory()->create(['code' => 'ENTRADA', 'bonus_bps' => 1_000]);
        $this->paidDeposit($user, 10_000, 'ENTRADA');

        app(LoyaltyCoupons::class)->issueEarned($user);
        $this->assertFalse(Promotion::query()->where('user_id', $user->id)->where('tier', 'silver')->exists());

        $this->settle($this->open($user, 3_000), win: false);
        // The coupon simply appears: the badge counter hands it out too.
        $this->actingAs($user)->getJson('/api/v1/promotions/waiting')->assertOk();
        $this->assertFalse(Promotion::query()->where('user_id', $user->id)->where('tier', 'gold')->exists());

        $silver = Promotion::query()->where('user_id', $user->id)->where('tier', 'silver')->firstOrFail();
        $this->assertSame(10_000, $silver->bonus_bps);
        $this->assertTrue($silver->ends_at->greaterThan(now()->addDays(29)));

        // The personal coupon works like any other, once.
        $this->paidDeposit($user, 5_000, $silver->code);
        $this->assertSame(5_000, BonusGrant::query()->where('promotion_id', $silver->id)->value('bonus_cents'));
        $this->requestDeposit($user, 5_000, $silver->code)->assertJsonPath('code', 'coupon_already_used');
    }

    #[Test]
    public function the_panel_lists_public_coupons_and_checks_hidden_ones(): void
    {
        $user = User::factory()->withRealAccount()->create(['created_at' => now()->subDays(40)]);
        Promotion::factory()->create(['code' => 'PUBLICO', 'title' => 'Bônus de Natal']);
        Promotion::factory()->hidden()->create(['code' => 'VIP', 'bonus_bps' => 5_000, 'max_bonus_cents' => 10_000]);
        Promotion::factory()->create(['code' => 'PAUSADO', 'is_active' => false]);

        $this->actingAs($user)->getJson('/api/v1/promotions')
            ->assertOk()
            ->assertJsonCount(1, 'coupons')
            ->assertJsonPath('coupons.0.code', 'PUBLICO')
            ->assertJsonPath('coupons.0.rollover_multiplier', 10);

        $this->actingAs($user)->postJson('/api/v1/promotions/check', ['code' => 'vip', 'amount_cents' => 50_000])
            ->assertOk()
            ->assertJsonPath('code', 'VIP')
            ->assertJsonPath('bonus_cents', 10_000)
            ->assertJsonPath('required_turnover_cents', 600_000);
        $this->actingAs($user)->postJson('/api/v1/promotions/check', ['code' => 'PAUSADO'])->assertJsonPath('code', 'coupon_unavailable');
    }

    #[Test]
    public function administrators_create_and_edit_coupons(): void
    {
        $admin = User::factory()->admin()->create();
        $asAdmin = fn () => $this->actingAs($admin)->withSession(['auth.password_confirmed_at' => time()]);
        $payload = [
            'code' => 'natal 100',
            'title' => 'Bônus de Natal',
            'description' => null,
            'bonus_bps' => 10_000,
            'max_bonus_cents' => 50_000,
            'min_deposit_cents' => 5_000,
            'starts_at' => null,
            'ends_at' => now()->addMonth()->toIso8601ZuluString(),
            'max_redemptions' => 100,
            'is_public' => true,
            'is_active' => true,
        ];

        $asAdmin()->post('/admin/promocoes', $payload)->assertSessionHas('status');
        $asAdmin()->post('/admin/promocoes', $payload)->assertSessionHasErrors('code');
        $asAdmin()->post('/admin/promocoes', [...$payload, 'code' => 'ÇÃO!'])->assertSessionHasErrors('code');
        $asAdmin()->post('/admin/promocoes', [...$payload, 'code' => 'DEMAIS', 'bonus_bps' => 30_001])->assertSessionHasErrors('bonus_bps');

        $promotion = Promotion::query()->firstOrFail();
        $this->assertSame('NATAL100', $promotion->code);
        $this->assertSame(10, $promotion->rollover_multiplier);

        $asAdmin()->put("/admin/promocoes/{$promotion->id}", [...$payload, 'is_active' => false])->assertSessionHas('status');
        $this->assertFalse($promotion->fresh()->is_active);
        $this->assertDatabaseHas('audit_logs', ['action' => 'admin.promotion_updated', 'actor_id' => $admin->id]);

        $personal = Promotion::factory()->create(['user_id' => User::factory()->create()->id, 'tier' => 'welcome', 'is_public' => false]);
        $asAdmin()->put("/admin/promocoes/{$personal->id}", $payload)->assertNotFound();
        $asAdmin()->get('/admin/promocoes')->assertInertia(fn ($page) => $page->has('promotions.data', 1)->where('loyalty.0.tier', 'welcome')->where('loyalty.0.issued', 1));

        $this->actingAs(User::factory()->create())->get('/admin/promocoes')->assertForbidden();
    }

    #[Test]
    public function administrators_edit_the_automatic_coupons(): void
    {
        $admin = User::factory()->admin()->create();
        $asAdmin = fn () => $this->actingAs($admin)->withSession(['auth.password_confirmed_at' => time()]);
        $client = User::factory()->create();
        app(LoyaltyCoupons::class)->issueEarned($client);
        $issued = Promotion::query()->where('user_id', $client->id)->where('tier', 'welcome')->firstOrFail();

        $levels = collect(config('platform.bonus.levels'))->map(fn (array $level): array => collect($level)->only(['name', 'prefix', 'bonus_bps', 'max_bonus_cents', 'min_deposit_cents', 'deposited_cents', 'volume_cents', 'enabled'])->all())->all();
        $levels['welcome'] = [...$levels['welcome'], 'prefix' => 'bemvindo70', 'bonus_bps' => 7_000, 'max_bonus_cents' => 70_000];
        $levels['silver'] = [...$levels['silver'], 'deposited_cents' => 0, 'volume_cents' => 0, 'enabled' => false];
        $payload = ['rollover_multiplier' => 12, 'coupon_days' => 20, 'apply_to_issued' => true, 'levels' => $levels];

        $asAdmin()->put('/admin/promocoes/niveis', [...$payload, 'levels' => [...$levels, 'gold' => [...$levels['gold'], 'prefix' => 'BEMVINDO70']]])->assertSessionHasErrors('levels.gold.prefix');
        $asAdmin()->put('/admin/promocoes/niveis', [...$payload, 'levels' => [...$levels, 'gold' => [...$levels['gold'], 'bonus_bps' => 30_001]]])->assertSessionHasErrors('levels.gold.bonus_bps');
        $asAdmin()->put('/admin/promocoes/niveis', [...$payload, 'levels' => [...$levels, 'extra' => $levels['gold']]])->assertSessionHasErrors('levels');
        $asAdmin()->put('/admin/promocoes/niveis', $payload)->assertSessionHas('status');

        $this->assertDatabaseHas('platform_settings', ['key' => 'bonus_levels']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'platform.settings_updated', 'actor_id' => $admin->id]);
        $this->assertSame(12, config('platform.bonus.rollover_multiplier'));

        // The coupon the client has not used yet takes the new values.
        $issued->refresh();
        $this->assertSame(7_000, $issued->bonus_bps);
        $this->assertSame(70_000, $issued->max_bonus_cents);
        $this->assertSame(12, $issued->rollover_multiplier);
        $this->assertSame('Bônus de boas-vindas de 70%', $issued->title);

        // New clients get the new code and validity, and a level switched off issues nothing.
        $newcomer = User::factory()->create();
        app(LoyaltyCoupons::class)->issueEarned($newcomer);
        $welcome = Promotion::query()->where('user_id', $newcomer->id)->sole();
        $this->assertStringStartsWith('BEMVINDO70-', $welcome->code);
        $this->assertTrue($welcome->ends_at->equalTo($newcomer->created_at->toImmutable()->addDays(20)));

        $asAdmin()->get('/admin/promocoes')->assertInertia(fn ($page) => $page
            ->where('rolloverMultiplier', 12)
            ->where('couponDays', 20)
            ->where('loyalty.0.bonus_bps', 7_000)
            ->where('loyalty.1.enabled', false));

        $this->actingAs(User::factory()->create())->put('/admin/promocoes/niveis', $payload)->assertForbidden();
    }
}
