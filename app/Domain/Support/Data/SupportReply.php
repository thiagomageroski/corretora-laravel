<?php

namespace App\Domain\Support\Data;

final readonly class SupportReply
{
    public const SOURCE_ASSISTANT = 'assistant';

    public const SOURCE_HELP_CENTER = 'help_center';

    /**
     * @param  list<array<string, mixed>>  $cards
     * @param  list<array{id: string, question: string, answer: string}>  $articles
     */
    public function __construct(
        public string $text,
        public string $source,
        public array $cards = [],
        public array $articles = [],
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return ['text' => $this->text, 'source' => $this->source, 'cards' => $this->cards, 'articles' => $this->articles];
    }
}
