<?php

namespace App\Domain\Support;

/**
 * Takes documents, PIX keys, e-mails and phone numbers out of what a client
 * typed before it leaves for the language model.
 */
final class PersonalDataRedactor
{
    private const MASK = '[***]';

    private const PATTERNS = [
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
        // What is left of long numbers, such as a bank account.
        '/(?<!\d)\d{9,}(?!\d)/',
    ];

    public static function redact(string $text): string
    {
        return (string) preg_replace(self::PATTERNS, self::MASK, $text);
    }
}
