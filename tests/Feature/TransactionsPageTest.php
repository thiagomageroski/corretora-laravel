<?php

namespace Tests\Feature;

use App\Enums\WithdrawalStatus;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\Test;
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

    #[Test]
    public function it_shows_the_account_in_use_by_default(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();

        $this->withoutVite()->actingAs($user)->get('/transacoes')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Transactions')
            ->where('account', 'demo')
            ->where('hasReal', true)
            ->where('totals', null)
            ->where('demoReset.min_cents', 100_000)
            ->where('demoReset.max_cents', 1_000_000)
            ->where('deposits', [])
            ->where('entries.data', fn ($entries): bool => collect($entries)->every(fn (array $entry): bool => $entry['type'] !== 'deposit_credit')));
    }

    #[Test]
    public function the_real_account_lists_its_ledger_and_only_completed_payouts_in_the_totals(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();
        $this->withdrawal($user, 5_000, WithdrawalStatus::Completed);
        $this->withdrawal($user, 9_000, WithdrawalStatus::Rejected);

        $this->withoutVite()->actingAs($user)->get('/transacoes?conta=real')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('account', 'real')
            ->where('wallet.available_cents', self::REAL_BALANCE)
            ->where('totals.withdrawn_cents', 5_000)
            ->has('withdrawals.data', 2)
            ->where('entries.data.0.type', 'deposit_credit')
            ->where('entries.data.0.available_delta_cents', self::REAL_BALANCE));
    }

    #[Test]
    public function the_type_filter_keeps_only_its_movements(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount(self::REAL_BALANCE)->create();

        $this->withoutVite()->actingAs($user)->get('/transacoes?conta=real&tipo=saques')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('filter', 'saques')
            ->has('entries.data', 0));

        $this->withoutVite()->actingAs($user)->get('/transacoes?conta=real&tipo=depositos')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->has('entries.data', 1));

        $this->actingAs($user)->get('/transacoes?tipo=tudo')->assertSessionHasErrors('tipo');
    }

    #[Test]
    public function asking_for_the_real_account_without_one_shows_the_demo(): void
    {
        $user = User::factory()->withDemoWallet()->create();

        $this->withoutVite()->actingAs($user)->get('/transacoes?conta=real')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('account', 'demo')
            ->where('hasReal', false));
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
