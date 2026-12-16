<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Applies the language the visitor picked in the header, kept in a plain
 * (unencrypted) cookie so error pages outside the web middleware can read it too.
 */
class SetLocale
{
    public const COOKIE = 'locale';

    public function handle(Request $request, Closure $next): Response
    {
        app()->setLocale(self::fromRequest($request));

        return $next($request);
    }

    /**
     * The visitor's chosen language, or the platform default when none was chosen.
     */
    public static function fromRequest(Request $request): string
    {
        $chosen = $request->cookie(self::COOKIE);

        return is_string($chosen) && self::isSupported($chosen) ? $chosen : self::default();
    }

    public static function isSupported(string $locale): bool
    {
        return in_array($locale, self::supported(), true);
    }

    /**
     * @return list<string>
     */
    public static function supported(): array
    {
        return config('app.supported_locales');
    }

    public static function default(): string
    {
        $configured = config('app.locale');

        return self::isSupported($configured) ? $configured : self::supported()[0];
    }
}
