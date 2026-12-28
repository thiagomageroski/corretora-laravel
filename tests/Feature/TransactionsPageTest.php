<?php

namespace Tests\Feature;

use App\Domain\Wallet\LedgerService;
use App\Domain\Wallet\TransactionHistory;
use App\Enums\DepositStatus;
use App\Enums\LedgerEntryType;
use App\Enums\WithdrawalStatus;
use App\Models\User;
use App\Models\UserPreference;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class TransactionsPageTest extends TestCase
{
    use RefreshDatabase;

    private const REAL_BALANCE = 40_000;

    protected function setUp(): void
    {
        parent::setUp();

        config(['platform.real_money_enabled' => true]);
    }

    private function withdrawal(User $user, int $amountCents, WithdrawalStatus $status): void
    {
        $user->withdrawals()->create([
            'wallet_id' => $user->findRealWallet()->id,
            'amount_cents' => $amountCents,
            'currency' => 'BRL',
            'status' => $status,
            'pix_key_type' => 'email',
            'pix_key' => 'titular@example.com',
            'provider' => 'amplopay',
            'idempotency_key' => (string) Str::uuid(),
        ]);
    }

    private function deposit(User $user, int $amountCents, DepositStatus $status): void
    {
        $user->deposits()->create([
            'wallet_id' => $user->findRealWallet()->id,
            'amount_cents' => $amountCents,
            'currency' => 'BRL',
            'status' => $status,
            'provider' => 'amplopay',
            'idempotency_key' => (string) Str::uuid(),
        ]);
    }

    private function postEntry(User $user, LedgerEntryType $type, int $availableDeltaCents, int $reservedDeltaCents, ?string $reason = null): void
    {
        app(LedgerService::class)->post($user->findRealWallet(), $type, $availableDeltaCents, $reservedDeltaCents, (string) Str::uuid(), reason: $reason);
    }

    /**
     * The page as seen while the real account is the one in use.
     */
    private function realHistory(User $user, string $query = ''): TestResponse
    {
        return $this->withoutVite()->actingAs($user)->withSession(['trading_environment' => 'real'])->get('/transacoes'.$query);
    }

    #[Test]
    public function it_shows_the_account_in_use_by_default(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();

        $this->withoutVite()->actingAs($user)->get('/transacoes')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Transactions')
            ->where('account', 'demo')
            ->has('transactions.data', 1)
            ->where('transactions.data.0.kind', 'entry')
            ->where('transactions.data.0.entry.type', 'demo_grant'));
    }

    #[Test]
    public function the_real_account_lists_its_payments_whatever_their_status(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();
        $this->withdrawal($user, 5_000, WithdrawalStatus::Completed);
        $this->withdrawal($user, 9_000, WithdrawalStatus::Rejected);

        $this->realHistory($user)->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('account', 'real')
            ->has('transactions.data', 2)
            ->where('transactions.data.0.kind', 'withdrawal')
            ->where('transactions.data.0.withdrawal.status', 'rejected')
            ->where('transactions.data.1.withdrawal.status', 'completed'));
    }

    #[Test]
    public function each_payment_appears_once_and_trades_do_not_appear(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();
        $this->deposit($user, 3_000, DepositStatus::Completed);
        $this->postEntry($user, LedgerEntryType::WithdrawalReserve, -5_000, 5_000);
        $this->withdrawal($user, 5_000, WithdrawalStatus::Requested);
        $this->postEntry($user, LedgerEntryType::PositionReserve, -1_000, 1_000);
        $this->postEntry($user, LedgerEntryType::PositionSettlement, 1_850, -1_000);
        $this->postEntry($user, LedgerEntryType::AdminAdjustment, 2_500, 0, 'Correção de saldo');

        $this->realHistory($user)->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('transactions.total', 3)
            ->where('transactions.data', fn ($transactions): bool => collect($transactions)->pluck('kind')->sort()->values()->all() === ['deposit', 'entry', 'withdrawal'])
            ->where('transactions.data', fn ($transactions): bool => collect($transactions)->firstWhere('kind', 'entry')['entry']['amount_cents'] === 2_500
                && collect($transactions)->firstWhere('kind', 'entry')['entry']['reason'] === 'Correção de saldo'));
    }

    #[Test]
    public function transactions_of_every_kind_share_one_order_and_pagination(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();

        $this->travelTo(now()->addDay());
        $this->deposit($user, 1_111, DepositStatus::Expired);
        $this->travelTo(now()->addDay());
        $this->postEntry($user, LedgerEntryType::AdminAdjustment, 2_222, 0, 'Correção de saldo');

        for ($count = 1; $count <= TransactionHistory::PER_PAGE - 1; $count++) {
            $this->travelTo(now()->addDay());
            $this->withdrawal($user, $count * 100, WithdrawalStatus::Canceled);
        }

        $this->realHistory($user)->assertInertia(fn (AssertableInertia $page) => $page
            ->has('transactions.data', TransactionHistory::PER_PAGE)
            ->where('transactions.total', TransactionHistory::PER_PAGE + 1)
            ->where('transactions.data.0.withdrawal.amount_cents', (TransactionHistory::PER_PAGE - 1) * 100)
            ->where('transactions.data.'.(TransactionHistory::PER_PAGE - 1).'.entry.amount_cents', 2_222));

        $this->realHistory($user, '?page=2')->assertInertia(fn (AssertableInertia $page) => $page
            ->has('transactions.data', 1)
            ->where('transactions.data.0.deposit.amount_cents', 1_111));
    }

    #[Test]
    public function the_history_never_shows_another_customers_transactions(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();
        $other = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();
        $this->deposit($other, 3_000, DepositStatus::Completed);
        $this->withdrawal($other, 5_000, WithdrawalStatus::Completed);
        $this->postEntry($other, LedgerEntryType::AdminAdjustment, 2_500, 0, 'Correção de saldo');

        $this->realHistory($user)->assertInertia(fn (AssertableInertia $page) => $page
            ->has('transactions.data', 0));
    }

    #[Test]
    #[TestWith(['depositos', 'deposit'])]
    #[TestWith(['saques', 'withdrawal'])]
    #[TestWith(['promocoes', null])]
    public function the_type_filter_keeps_only_its_transactions(string $filter, ?string $kind): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();
        $this->deposit($user, 3_000, DepositStatus::Completed);
        $this->withdrawal($user, 5_000, WithdrawalStatus::Completed);
        $this->postEntry($user, LedgerEntryType::AdminAdjustment, 2_500, 0, 'Correção de saldo');

        $this->realHistory($user, "?tipo={$filter}")->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filter', $filter)
            ->where('transactions.data', fn ($transactions): bool => collect($transactions)->pluck('kind')->all() === array_filter([$kind])));
    }

    #[Test]
    public function the_type_filter_also_applies_to_the_demo_account(): void
    {
        $user = User::factory()->withDemoWallet()->create();

        $this->withoutVite()->actingAs($user)->get('/transacoes?tipo=depositos')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('account', 'demo')
            ->where('filter', 'depositos')
            ->has('transactions.data', 0));
    }

    #[Test]
    public function the_currency_of_the_balance_can_be_chosen(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();
        $this->deposit($user, 3_000, DepositStatus::Completed);

        $this->realHistory($user)->assertInertia(fn (AssertableInertia $page) => $page
            ->where('currency', null)
            ->where('currencies', ['BRL']));
        $this->realHistory($user, '?moeda=BRL')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('currency', 'BRL')
            ->has('transactions.data', 1));
        $this->get('/transacoes?moeda=XYZ')->assertSessionHasErrors('moeda');
    }

    #[Test]
    public function the_period_covers_whole_days_in_the_clients_time_zone(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();

        // 00:00 on the 10th and 23:59 on the 11th in Sao Paulo, three hours behind UTC, and one second outside each end.
        foreach (['2026-11-10 02:59:59' => 100, '2026-11-10 03:00:00' => 200, '2026-11-12 02:59:59' => 300, '2026-11-12 03:00:00' => 400] as $moment => $amountCents) {
            $this->travelTo($moment);
            $this->deposit($user, $amountCents, DepositStatus::Expired);
        }

        $amounts = fn (string $query): array => array_column(array_column($this->realHistory($user, $query)->assertOk()->inertiaProps('transactions.data'), 'deposit'), 'amount_cents');

        $this->assertSame([300, 200], $amounts('?de=2026-11-10&ate=2026-11-11&fuso=America/Sao_Paulo'));
        $this->assertSame([200, 100], $amounts('?de=2026-11-10&ate=2026-11-11&fuso=UTC'));
        $this->assertSame([400, 300, 200], $amounts('?de=2026-11-10'));
        $this->assertSame([100], $amounts('?ate=2026-11-09'));

        $user->preference()->create([...UserPreference::DEFAULTS, 'timezone' => 'UTC']);
        $user->refresh();
        $this->assertSame([200, 100], $amounts('?de=2026-11-10&ate=2026-11-11&fuso=America/Sao_Paulo'));
    }

    #[Test]
    public function the_period_and_the_type_apply_together_to_every_kind(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();

        foreach (['2026-11-10 15:00:00', '2026-12-10 15:00:00'] as $moment) {
            $this->travelTo($moment);
            $this->deposit($user, 3_000, DepositStatus::Completed);
            $this->withdrawal($user, 5_000, WithdrawalStatus::Completed);
            $this->postEntry($user, LedgerEntryType::AdminAdjustment, 2_500, 0, 'Correção de saldo');
        }

        $this->realHistory($user, '?de=2026-11-01&ate=2026-11-30')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('period', ['from' => '2026-11-01', 'to' => '2026-11-30'])
            ->where('transactions.total', 3));
        $this->realHistory($user, '?de=2026-11-01&ate=2026-11-30&tipo=saques')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('transactions.total', 1)
            ->where('transactions.data.0.kind', 'withdrawal'));
    }

    #[Test]
    #[TestWith(['de=ontem', 'de'])]
    #[TestWith(['de=2026-11-10&ate=2026-11-09', 'ate'])]
    #[TestWith(['de=2026-11-10&fuso=Marte', 'fuso'])]
    public function an_invalid_period_is_refused(string $query, string $field): void
    {
        $user = User::factory()->withDemoWallet()->create();

        $this->actingAs($user)->get("/transacoes?{$query}")->assertSessionHasErrors($field);
    }

    #[Test]
    #[TestWith(['tudo'])]
    #[TestWith(['ajustes'])]
    #[TestWith(['operacoes'])]
    public function an_unknown_type_is_refused(string $filter): void
    {
        $user = User::factory()->withDemoWallet()->create();

        $this->actingAs($user)->get("/transacoes?tipo={$filter}")->assertSessionHasErrors('tipo');
    }

    #[Test]
    public function having_no_real_account_shows_the_demo(): void
    {
        $user = User::factory()->withDemoWallet()->create();

        $this->realHistory($user)->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('account', 'demo')
            ->where('transactions.data.0.entry.type', 'demo_grant'));
    }

    #[Test]
    public function the_old_wallet_address_leads_to_the_history(): void
    {
        $user = User::factory()->withDemoWallet()->create();

        $this->actingAs($user)->get('/carteira')->assertRedirect('/transacoes');
    }

    #[Test]
    public function the_withdrawal_card_receives_the_limits(): void
    {
        config(['platform.real.min_withdrawal_cents' => 3_000, 'platform.real.daily_withdrawal_limit_cents' => 90_000]);
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();

        $this->withoutVite()->actingAs($user)->get('/transacoes')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('realAccount.withdrawal_limits.min_cents', 3_000)
            ->where('realAccount.withdrawal_limits.daily_cents', 90_000));
    }
}
