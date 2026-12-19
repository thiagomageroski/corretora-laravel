<?php

namespace App\Domain\Support\Data;

/**
 * A lookup the model asked for. The arguments are untrusted input, read only
 * through the methods below: anything unexpected counts as not given.
 */
final readonly class ToolCall
{
    private const MAX_TEXT_LENGTH = 60;

    /**
     * @param  array<string, mixed>  $arguments
     */
    public function __construct(
        public string $id,
        public string $name,
        public array $arguments,
    ) {}

    public function text(string $argument): ?string
    {
        $value = $this->arguments[$argument] ?? null;

        return is_string($value) && trim($value) !== '' ? mb_substr(trim($value), 0, self::MAX_TEXT_LENGTH) : null;
    }

    /**
     * A whole number from 1 up, cut at the maximum.
     */
    public function positive(string $argument, int $max): ?int
    {
        $value = filter_var($this->arguments[$argument] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

        return $value === false ? null : min($value, $max);
    }
}
