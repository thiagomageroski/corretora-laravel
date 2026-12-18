<?php

namespace App\Domain\Support;

use RuntimeException;

/**
 * The language model could not answer: not configured, over its limit, down or
 * with an unusable reply. The chat then answers from the help center.
 */
final class SupportModelUnavailable extends RuntimeException
{
    public function __construct(
        public readonly string $reason,
        public readonly ?int $httpStatus = null,
    ) {
        parent::__construct("Support model unavailable: {$reason}.");
    }
}
