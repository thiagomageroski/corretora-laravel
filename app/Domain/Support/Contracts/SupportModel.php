<?php

namespace App\Domain\Support\Contracts;

use App\Domain\Support\Data\ModelReply;
use App\Domain\Support\SupportModelUnavailable;

/**
 * The language model behind the support chat. Messages and tools follow the
 * chat completions format that most providers accept, so moving to another one
 * means writing one class and binding it in AppServiceProvider.
 */
interface SupportModel
{
    /**
     * Whether a call is worth making now: configured and not in a rate limit pause.
     */
    public function isAvailable(): bool;

    /**
     * @param  list<array<string, mixed>>  $messages
     * @param  list<array<string, mixed>>  $tools
     * @param  bool  $mayUseTools  False when the reply must be text, after the last lookup.
     *
     * @throws SupportModelUnavailable
     */
    public function reply(array $messages, array $tools, bool $mayUseTools): ModelReply;
}
