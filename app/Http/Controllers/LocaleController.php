<?php

namespace App\Http\Controllers;

use App\Http\Middleware\SetLocale;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Saves the language picked in the header, on this browser and on the signed-in
 * account, and reloads the page in it.
 */
class LocaleController extends Controller
{
    /** One year, in minutes. */
    private const COOKIE_MINUTES = 60 * 24 * 365;

    public function __invoke(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'locale' => ['required', 'string', Rule::in(SetLocale::supported())],
        ]);

        $request->user()?->update(['locale' => $validated['locale']]);

        return back()->withCookie(cookie(SetLocale::COOKIE, $validated['locale'], self::COOKIE_MINUTES));
    }
}
