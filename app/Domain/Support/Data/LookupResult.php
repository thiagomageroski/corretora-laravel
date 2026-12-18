<?php

namespace App\Domain\Support\Data;

final readonly class LookupResult
{
    /**
     * @param  array<string, mixed>  $forModel  What the model reads: formatted, with no identity or payment data.
     * @param  array<string, mixed>|null  $card  What the client sees, straight from the records.
     */
    public function __construct(
        public array $forModel,
        public ?array $card = null,
    ) {}
}
