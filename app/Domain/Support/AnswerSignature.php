<?php

namespace App\Domain\Support;

use App\Models\User;

/**
 * The conversation lives in the browser and comes back with each message. The
 * signature proves that an answer in it was written here, for this client, so
 * nobody can put words in the assistant's mouth to bend its rules.
 */
final class AnswerSignature
{
    public static function for(User $user, string $answer): string
    {
        return hash_hmac('sha256', "support-answer|{$user->id}|{$answer}", (string) config('app.key'));
    }

    public static function matches(User $user, string $answer, ?string $signature): bool
    {
        return $signature !== null && hash_equals(self::for($user, $answer), $signature);
    }
}
