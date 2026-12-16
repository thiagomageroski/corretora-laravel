<?php

namespace App\Domain\Support\Data;

/**
 * A lookup the model asked for. The arguments are untrusted input.
 */
final readonly class ToolCall
{
    /**
     * @param  array<string, mixed>  $arguments
     */
    public function __construct(
        public string $id,
        public string $name,
        public array $arguments,
    ) {}
}
