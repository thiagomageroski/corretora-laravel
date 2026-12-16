<?php

namespace Tests\Feature;

use App\Http\Middleware\SetLocale;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
