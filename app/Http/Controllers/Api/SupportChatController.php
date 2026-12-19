<?php

namespace App\Http\Controllers\Api;

use App\Domain\Support\AnswerSignature;
use App\Domain\Support\SupportAgent;
use App\Http\Controllers\Controller;
use App\Http\Requests\SupportMessageRequest;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class SupportChatController extends Controller
{
    /** Longer than an answer can take, in case the process dies with the lock. */
    private const LOCK_SECONDS = 90;

    private const WAIT_SECONDS = 5;

    /**
     * Answer one message of the support chat. Nothing of the conversation is
     * stored, and each client has one question answered at a time.
     */
    public function __invoke(SupportMessageRequest $request, SupportAgent $agent): JsonResponse
    {
        $user = $request->user();

        try {
            $reply = Cache::lock("support-chat:{$user->id}", self::LOCK_SECONDS)->block(
                self::WAIT_SECONDS,
                fn () => $agent->reply($request->context(), $request->validated('message'), $request->history()),
            );
        } catch (LockTimeoutException) {
            abort(429);
        }

        return response()
            ->json(['data' => [...$reply->toArray(), 'signature' => AnswerSignature::for($user, $reply->text)]])
            ->header('Cache-Control', 'no-store, private');
    }
}
