<?php

namespace App\Http\Controllers\Api;

use App\Domain\Wallet\DemoWalletManager;
use App\Http\Controllers\Controller;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DemoWalletController extends Controller
{
    public function reset(Request $request, DemoWalletManager $manager): JsonResponse
    {
        // Any amount within the range of the suggested ones, typed or picked.
        $options = config('platform.demo.reset_options_cents');
        $validated = $request->validate([
            'amount_cents' => ['nullable', 'integer', 'between:'.min($options).','.max($options)],
        ], [
            'amount_cents.between' => __('Escolha um valor entre :min e :max.', ['min' => Money::format(min($options)), 'max' => Money::format(max($options))]),
        ]);

        $entry = $manager->reset($request->user(), $validated['amount_cents'] ?? null);

        return response()->json([
            'available_cents' => $entry->available_after_cents,
            'reserved_cents' => $entry->reserved_after_cents,
        ]);
    }
}
