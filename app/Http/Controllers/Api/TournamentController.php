<?php

namespace App\Http\Controllers\Api;

use App\Domain\Tournaments\TournamentService;
use App\Domain\Trading\Leaderboard;
use App\Http\Controllers\Controller;
use App\Models\Tournament;
use App\Models\TournamentEntry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Tournaments for the side panel: the list, one tournament with its live
 * ranking by the profit of real trades, and entering one.
 */
class TournamentController extends Controller
{
    private const RANKING_SIZE = 50;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $entries = TournamentEntry::query()->where('user_id', $user->id)->get()->keyBy('tournament_id');

        $tournaments = Tournament::query()
            ->visible()
            ->withCount('entries')
            ->where(fn ($query) => $query->whereNull('finalized_at')->orWhere('finalized_at', '>=', now()->subDays(30)))
            ->orderBy('ends_at')
            ->limit(60)
            ->get()
            ->map(fn (Tournament $tournament): array => $this->summary($tournament, $entries[$tournament->id] ?? null))
            ->sortBy(fn (array $row): int => array_search($row['status'], [Tournament::STATUS_RUNNING, Tournament::STATUS_UPCOMING, Tournament::STATUS_CLOSING, Tournament::STATUS_FINISHED, Tournament::STATUS_CANCELED], true))
            ->values();

        return response()->json(['data' => $tournaments]);
    }

    public function show(Request $request, Tournament $tournament, TournamentService $service, Leaderboard $names): JsonResponse
    {
        $user = $request->user();
        $tournament->loadCount('entries');
        $entry = $service->entryOf($user, $tournament);
        $standings = $service->standings($tournament);
        $mine = $entry === null ? false : $standings->search(fn (TournamentEntry $row): bool => $row->id === $entry->id);

        return response()->json([
            'data' => [
                ...$this->summary($tournament, $entry),
                'prizes' => $tournament->prizes(),
                'real_balance_cents' => $entry === null ? $service->realBalanceOf($user) : null,
                'ranking' => $standings->take(self::RANKING_SIZE)->map(fn (TournamentEntry $row, int $index): array => [
                    'rank' => $row->final_rank ?? $index + 1,
                    ...$names->displayName($row->user),
                    'profit_cents' => (int) $row->getAttribute('profit_cents'),
                    'prize_cents' => $row->prize_cents,
                    'is_me' => $row->user_id === $user->id,
                ]),
                'me' => $mine === false ? null : [
                    'rank' => $standings[$mine]->final_rank ?? $mine + 1,
                    'profit_cents' => (int) $standings[$mine]->getAttribute('profit_cents'),
                    'trades' => $standings[$mine]->getAttribute('trades'),
                    'prize_cents' => $standings[$mine]->prize_cents,
                ],
            ],
        ]);
    }

    public function join(Request $request, Tournament $tournament, TournamentService $service): JsonResponse
    {
        $entry = $service->join($request->user(), $tournament);

        return response()->json(['data' => ['tournament_id' => $tournament->id, 'entry_id' => $entry->id]], 201);
    }

    /**
     * @return array<string, mixed>
     */
    private function summary(Tournament $tournament, ?TournamentEntry $entry): array
    {
        return [
            'id' => $tournament->id,
            'title' => $tournament->title,
            'description' => $tournament->description,
            'status' => $tournament->status(),
            'starts_at' => $tournament->starts_at->toIso8601ZuluString(),
            'ends_at' => $tournament->ends_at->toIso8601ZuluString(),
            'entry_fee_cents' => $tournament->entry_fee_cents,
            'min_balance_cents' => $tournament->min_balance_cents,
            'prize_pool_cents' => $tournament->prize_pool_cents,
            'max_participants' => $tournament->max_participants,
            'participants' => (int) $tournament->entries_count,
            'joined' => $entry !== null,
            'cancel_reason' => $tournament->cancel_reason,
        ];
    }
}
