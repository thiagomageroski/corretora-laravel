<?php

namespace Tests\Feature;

use App\Domain\Trading\OpenPosition;
use App\Domain\Trading\SettlePosition;
use App\Enums\TradeDirection;
use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class TradeHistoryPageTest extends TestCase
{
    use RefreshDatabase;

    private string $closePrice = '100';

    protected function setUp(): void
    {
        parent::setUp();
        Event::fake();

        Http::fake(['*/api/v3/klines*' => function (Request $request) {
            $openTime = (int) $request['startTime'];
            $close = $this->closePrice;

            return Http::response([[$openTime, $close, $close, $close, $close, '1', $openTime + 999, '1', 1, '1', '1', '0']]);
        }]);
    }

    /**
     * A CALL from 100 opened at a moment and, unless left open, settled at the price given.
     */
    private function trade(User $user, string $openedAt, int $stakeCents, ?string $closePrice = null): void
    {
        $this->travelTo($openedAt);
        $asset = Asset::factory()->withQuote('100')->create();
        $position = app(OpenPosition::class)->handle($user, $asset->load('quote'), TradeDirection::Call, $stakeCents, 60, (string) Str::uuid());

        if ($closePrice !== null) {
            $this->closePrice = $closePrice;
            app(SettlePosition::class)->handle($position, $position->expires_at->addSecond());
        }
    }

    #[Test]
    public function the_period_limits_the_list_to_whole_days_in_the_clients_time_zone(): void
    {
        $user = User::factory()->withDemoWallet()->create();

        // 00:00 on the 10th and 23:59 on the 11th in Sao Paulo, three hours behind UTC, and one second outside each end.
        $this->trade($user, '2026-11-10 02:59:59', 1_000, '50');
        $this->trade($user, '2026-11-10 03:00:00', 2_000, '50');
        $this->trade($user, '2026-11-12 02:59:59', 3_000, '50');
        $this->trade($user, '2026-11-12 03:00:00', 4_000, '50');

        $this->withoutVite()->actingAs($user)->get('/operacoes?de=2026-11-10&ate=2026-11-11&fuso=America/Sao_Paulo')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('period', ['from' => '2026-11-10', 'to' => '2026-11-11'])
            ->where('positions.data', fn ($positions): bool => collect($positions)->pluck('stake_cents')->all() === [3_000, 2_000])
            ->where('positions.meta.total', 2));
    }

    #[Test]
    public function the_result_filter_narrows_the_list_within_the_period(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $this->trade($user, '2026-11-10 15:00:00', 1_000, '150');
        $this->trade($user, '2026-11-10 16:00:00', 2_000, '50');
        $this->trade($user, '2026-11-10 17:00:00', 3_000);
        $this->trade($user, '2026-12-10 15:00:00', 4_000, '150');

        $this->withoutVite()->actingAs($user)->get('/operacoes?de=2026-11-10&ate=2026-11-10&result=won')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->has('positions.data', 1)
            ->where('positions.data.0.stake_cents', 1_000));
    }

    #[Test]
    public function the_instrument_limits_the_list(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $this->trade($user, '2026-11-10 15:00:00', 1_000, '150');
        $this->trade($user, '2026-11-10 16:00:00', 2_000, '150');
        $forex = AssetCategory::query()->firstOrCreate(['code' => 'forex'], ['name' => 'Pares de moedas', 'sort' => 1]);
        $user->positions()->where('stake_cents', 2_000)->firstOrFail()->asset->update(['asset_category_id' => $forex->id]);

        $this->withoutVite()->actingAs($user)->get('/operacoes?instrumento=forex')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->where('instrument', 'forex')
            ->has('positions.data', 1)
            ->where('positions.data.0.stake_cents', 2_000));
    }

    #[Test]
    public function only_instruments_that_can_be_traded_are_offered(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $tradable = Asset::factory()->create();
        AssetCategory::query()->firstOrCreate(['code' => 'indices'], ['name' => 'Bolsas mundiais', 'sort' => 4]);

        $this->withoutVite()->actingAs($user)->get('/operacoes')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('instruments', [$tradable->category->code]));
    }

    #[Test]
    public function the_account_can_be_chosen_without_switching_the_site_to_it(): void
    {
        $user = User::factory()->withDemoWallet()->withRealAccount()->create();
        $this->trade($user, '2026-11-10 15:00:00', 1_000, '150');

        $this->withoutVite()->actingAs($user)->withSession(['trading_environment' => 'real'])->get('/operacoes')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('account', 'real')
            ->has('positions.data', 0));
        $this->get('/operacoes?conta=demo')->assertSessionHas('trading_environment', 'real')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('account', 'demo')
            ->has('positions.data', 1));
    }

    #[Test]
    public function asking_for_a_real_account_that_does_not_exist_lists_nothing(): void
    {
        $user = User::factory()->withDemoWallet()->create();
        $this->trade($user, '2026-11-10 15:00:00', 1_000, '150');

        $this->withoutVite()->actingAs($user)->get('/operacoes?conta=real')->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
            ->has('positions.data', 0));
    }

    #[Test]
    #[TestWith(['result=hacked', 'result'])]
    #[TestWith(['conta=tournament', 'conta'])]
    #[TestWith(['instrumento=imoveis', 'instrumento'])]
    #[TestWith(['de=ontem', 'de'])]
    #[TestWith(['de=2026-11-10&ate=2026-11-09', 'ate'])]
    public function invalid_filters_are_refused(string $query, string $field): void
    {
        $user = User::factory()->withDemoWallet()->create();

        $this->actingAs($user)->get("/operacoes?{$query}")->assertSessionHasErrors($field);
    }
}
