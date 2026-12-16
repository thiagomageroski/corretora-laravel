<?php

namespace Tests\Feature;

use App\Http\Middleware\SetLocale;
use App\Models\Asset;
use App\Models\Deposit;
use App\Models\User;
use App\Notifications\DepositCredited;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\Test;
use Tests\TestCase;

class LocaleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    #[Test]
    public function pages_are_in_brazilian_portuguese_until_a_language_is_picked(): void
    {
        $this->get('/login')
            ->assertOk()
            ->assertSee('<html lang="pt-BR">', false)
            ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'pt_BR'));
    }

    #[Test]
    public function picking_a_language_stores_it_and_returns_to_the_page(): void
    {
        $this->from('/login')
            ->post('/locale', ['locale' => 'es'])
            ->assertRedirect('/login')
            ->assertPlainCookie(SetLocale::COOKIE, 'es');
    }

    #[Test]
    public function the_stored_language_applies_to_pages_and_server_messages(): void
    {
        $this->withUnencryptedCookie(SetLocale::COOKIE, 'en')
            ->get('/register')
            ->assertSee('<html lang="en">', false)
            ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'en'));

        $this->withUnencryptedCookie(SetLocale::COOKIE, 'es')
            ->from('/register')
            ->post('/register', ['email' => 'linguiça@gmail.com', 'phone' => '123'])
            ->assertSessionHasErrors([
                'first_name' => 'Este campo es obligatorio.',
                'email' => 'El correo electrónico no puede tener tildes, ç ni espacios. ¿Quisiste decir linguica@gmail.com?',
                'phone' => 'Introduce el teléfono con el código de área, como (11) 99999-9999.',
            ]);
    }

    #[Test]
    public function picking_a_language_while_signed_in_saves_it_on_the_account(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->from('/negociar')->post('/locale', ['locale' => 'en'])->assertRedirect('/negociar');

        $this->assertSame('en', $user->refresh()->locale);
    }

    #[Test]
    public function the_language_saved_on_the_account_wins_over_the_browser_cookie(): void
    {
        $user = User::factory()->withDemoWallet()->create(['locale' => 'es']);

        $this->actingAs($user)
            ->withUnencryptedCookie(SetLocale::COOKIE, 'en')
            ->get('/conta')
            ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'es'));
    }

    #[Test]
    public function registering_keeps_the_language_the_visitor_was_reading(): void
    {
        $this->withUnencryptedCookie(SetLocale::COOKIE, 'es')->post('/register', [
            'first_name' => 'Ana',
            'last_name' => 'Silva',
            'email' => 'ana@example.com',
            'phone' => '+55 11 99999-0000',
            'password' => 'Str0ng!Passw0rd#2026',
            'password_confirmation' => 'Str0ng!Passw0rd#2026',
            'accept_terms' => '1',
        ])->assertRedirect();

        $this->assertSame('es', User::query()->where('email', 'ana@example.com')->value('locale'));
    }

    #[Test]
    public function trade_refusals_come_back_in_the_account_language(): void
    {
        $user = User::factory()->withDemoWallet()->create(['locale' => 'en']);
        $asset = Asset::factory()->withQuote()->create();

        $this->actingAs($user)->postJson('/api/v1/positions', [
            'asset_id' => $asset->id,
            'direction' => 'call',
            'stake_cents' => 5_000,
            'duration_seconds' => 61,
            'idempotency_key' => (string) Str::uuid(),
        ])->assertUnprocessable()->assertJson(['code' => 'duration_not_allowed', 'message' => 'Expiry not available.']);
    }

    #[Test]
    public function e_mails_are_written_in_the_account_language(): void
    {
        $user = User::factory()->create(['first_name' => 'Ana', 'locale' => 'es']);
        $deposit = (new Deposit)->forceFill(['amount_cents' => 5_000, 'public_id' => 'dep_123']);

        $user->notify(new DepositCredited($deposit));

        $sent = Mail::mailer()->getSymfonyTransport()->messages()->sole()->getOriginalMessage();
        $this->assertSame('Depósito de R$ 50,00 confirmado', $sent->getSubject());
        $this->assertStringContainsString('¡Hola, Ana!', $sent->getTextBody());
        $this->assertStringContainsString('Operar ahora', $sent->getTextBody());
        $this->assertStringContainsString('Saludos,', $sent->getTextBody());
        $this->assertSame('pt_BR', app()->getLocale(), 'The language is only switched while the e-mail is written.');
    }

    #[Test]
    public function an_unsupported_language_is_refused_and_ignored(): void
    {
        $this->post('/locale', ['locale' => 'fr'])->assertSessionHasErrors('locale');

        $this->withUnencryptedCookie(SetLocale::COOKIE, 'fr')
            ->get('/login')
            ->assertInertia(fn (AssertableInertia $page) => $page->where('locale', 'pt_BR'));
    }

    #[Test]
    public function the_error_page_for_an_unknown_address_follows_the_stored_language(): void
    {
        $this->withUnencryptedCookie(SetLocale::COOKIE, 'en')
            ->get('/endereco-que-nao-existe')
            ->assertNotFound()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('ErrorPage')->where('locale', 'en'));
    }
}
