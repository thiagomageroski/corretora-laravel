<?php

namespace App\Domain\Support;

use Illuminate\Support\Str;
use Normalizer;

/**
 * Cleans the text that crosses the border with the language model: personal
 * data on the way out, made-up contacts and links on the way back.
 */
final class ChatSanitizer
{
    private const MASK = '[***]';

    /** Characters nobody sees, used to hide instructions or to break up a document number. */
    private const INVISIBLE = '/[\p{Cf}\p{Co}]|(?![\n\t])\p{Cc}/u';

    private const PERSONAL_DATA = [
        // Random PIX key.
        '/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i',
        '/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/u',
        // CNPJ, then CPF.
        '/(?<!\d)\d{2}[.\s]?\d{3}[.\s]?\d{3}[\/\s]?\d{4}[-\s]?\d{2}(?!\d)/',
        '/(?<!\d)\d{3}[.\s-]?\d{3}[.\s-]?\d{3}[.\s-]?\d{2}(?!\d)/',
        // Card number.
        '/(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{1,7}(?!\d)/',
        // Phone, with or without country and area codes.
        '/(?<!\d)(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?9\s?\d{4}[-\s]?\d{4}(?!\d)/',
        '/(?<!\d)\(?\d{2}\)?\s?\d{4}-\d{4}(?!\d)/',
        // A number typed digit by digit.
        '/(?<!\d)\d(?:[\s.\/-]\d(?!\d)){8,}/',
        // What is left of long numbers, such as a bank account.
        '/(?<!\d)\d{9,}(?!\d)/',
    ];

    private const EMAIL = '/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/u';

    private const LINK = '~(?<![@\w.-])(?:https?://[^\s<>()]+|(?:[\w-]+\.)+(?:com|net|org|xyz)(?:\.br)?\b(?:/[^\s<>()]*)?|(?:wa|t)\.me/[^\s<>()]+)~iu';

    /** Needs an area code, the leading 9 or 0800, so prices and spans of years are left alone. */
    private const PHONE = '/(?<![\d.,])(?:\+?55[\s\p{Pd}]?)?(?:\(\d{2}\)\s?(?:9\s?)?\d{4}[\s\p{Pd}]?\d{4}|(?:\d{2}[\s\p{Pd}]?(?:9\s?)?|9\s?)\d{4}\p{Pd}\d{4})(?![\d\p{Pd}])|\b0800[\s\p{Pd}]?\d{3}[\s\p{Pd}]?\d{4}\b/u';

    private const MARKDOWN = [
        '/\*\*(.+?)\*\*/su' => '$1',
        '/^#{1,6}\s+/mu' => '',
        '/`([^`]*)`/u' => '$1',
        '/^(\s*)\*\s+/mu' => '$1- ',
    ];

    /**
     * What a client typed, without documents, PIX keys, e-mails and phones.
     * Look-alike digits and dashes are made plain first, so they cannot slip by.
     */
    public static function fromClient(string $text): string
    {
        $plain = Normalizer::normalize(self::visible($text), Normalizer::FORM_KC) ?: '';
        $plain = (string) preg_replace('/\p{Pd}/u', '-', $plain);

        return (string) preg_replace(self::PERSONAL_DATA, self::MASK, $plain);
    }

    /**
     * The model's answer as plain text. Models make up addresses, and a client
     * would trust them: only FastBroker's own contact and site are kept.
     */
    public static function fromModel(string $text): string
    {
        $contact = (string) config('platform.legal.contact_email');

        $text = (string) preg_replace(array_keys(self::MARKDOWN), array_values(self::MARKDOWN), self::visible($text));
        $text = (string) preg_replace(self::EMAIL, $contact !== '' ? $contact : self::MASK, $text);
        $text = (string) preg_replace_callback(self::LINK, fn (array $match): string => self::isOwnSite($match[0]) ? $match[0] : self::MASK, $text);

        return Str::trim((string) preg_replace(self::PHONE, self::MASK, $text));
    }

    private static function visible(string $text): string
    {
        return (string) preg_replace(self::INVISIBLE, '', $text);
    }

    private static function isOwnSite(string $link): bool
    {
        $link = Str::lower($link);
        $host = parse_url(Str::startsWith($link, ['http://', 'https://']) ? $link : "https://{$link}", PHP_URL_HOST);

        return is_string($host) && $host === Str::lower((string) parse_url((string) config('app.url'), PHP_URL_HOST));
    }
}
