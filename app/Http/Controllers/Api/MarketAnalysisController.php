<?php

namespace App\Http\Controllers\Api;

use App\Domain\Market\EconomicCalendar;
use App\Domain\Trading\Leaderboard;
use App\Enums\Environment;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The economic calendar and the leaderboard for the side panels. Everything
 * comes from real sources: the calendar feed and the platform's own trades.
 */
class MarketAnalysisController extends Controller
{
    public function calendar(EconomicCalendar $calendar): JsonResponse
    {
        return response()->json($calendar->thisWeek());
    }

    public function leaderboard(Request $request, Leaderboard $leaderboard): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['nullable', Rule::in(Leaderboard::PERIODS)],
            'account' => ['nullable', Rule::in([Environment::Real->value, Environment::Demo->value])],
        ]);

        $environment = Environment::from($validated['account'] ?? Environment::Real->value);

        return response()->json($leaderboard->for($environment, $validated['period'] ?? 'week', $request->user()));
    }
}
