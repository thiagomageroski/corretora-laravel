<?php

namespace App\Http\Controllers\Api;

use App\Domain\Support\SupportAgent;
use App\Http\Controllers\Controller;
use App\Http\Requests\SupportMessageRequest;
use Illuminate\Http\JsonResponse;

class SupportChatController extends Controller
{
    /**
     * Answer one message of the support chat. Nothing of the conversation is stored.
     */
    public function __invoke(SupportMessageRequest $request, SupportAgent $agent): JsonResponse
    {
        return response()->json(['data' => $agent->reply($request->context(), $request->validated('message'), $request->history())->toArray()]);
    }
}
