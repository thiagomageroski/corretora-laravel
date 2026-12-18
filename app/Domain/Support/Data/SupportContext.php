<?php

namespace App\Domain\Support\Data;

use App\Enums\Environment;
use App\Models\User;

/**
 * Who is asking. It comes from the session, never from the conversation, so
 * nothing written in the chat can point a lookup at another client.
 */
final readonly class SupportContext
{
    public function __construct(
        public User $user,
        public Environment $environment,
        public string $timezone,
    ) {}
}
