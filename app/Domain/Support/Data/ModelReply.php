<?php

namespace App\Domain\Support\Data;

final readonly class ModelReply
{
    /**
     * @param  list<ToolCall>  $toolCalls
     */
    public function __construct(
        public string $text,
        public array $toolCalls = [],
    ) {}
}
