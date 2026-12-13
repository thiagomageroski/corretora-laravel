<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Audit\AuditLogger;
use App\Domain\Tournaments\TournamentRejected;
use App\Domain\Tournaments\TournamentService;
use App\Http\Controllers\Controller;
use App\Models\Tournament;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Tournaments: creating, editing and canceling them. Once someone entered,
 * the entry fee and start date are fixed, so nobody plays under rules other
 * than the ones they accepted.
 */
class TournamentController extends Controller
{
    public function index(): Response
    {
        $tournaments = Tournament::query()
            ->withCount('entries')
            ->withSum('entries as fees_cents', 'fee_cents')
            ->withSum('entries as prizes_paid_cents', 'prize_cents')
            ->orderByDesc('starts_at')
            ->paginate(30)
            ->through(fn (Tournament $tournament): array => [
                'id' => $tournament->id,
                'title' => $tournament->title,
                'description' => $tournament->description,
                'status' => $tournament->status(),
                'starts_at' => $tournament->starts_at->toIso8601ZuluString(),
                'ends_at' => $tournament->ends_at->toIso8601ZuluString(),
                'entry_fee_cents' => $tournament->entry_fee_cents,
                'min_balance_cents' => $tournament->min_balance_cents,
                'prize_pool_cents' => $tournament->prize_pool_cents,
                'prize_distribution_bps' => $tournament->prize_distribution_bps,
                'max_participants' => $tournament->max_participants,
                'participants' => $tournament->entries_count,
                'fees_cents' => (int) $tournament->fees_cents,
                'prizes_paid_cents' => (int) $tournament->prizes_paid_cents,
                'cancel_reason' => $tournament->cancel_reason,
            ]);

        return Inertia::render('Admin/Tournaments', ['tournaments' => $tournaments]);
    }

    public function store(Request $request, AuditLogger $audit): RedirectResponse
    {
        $validated = $this->validated($request);
        $tournament = Tournament::query()->create([...$validated, 'created_by' => $request->user()->id]);
        $audit->record('admin.tournament_created', $tournament, $request->user()->id, $validated);

        return back()->with('status', "Torneio criado: {$tournament->title}.");
    }

    public function update(Request $request, Tournament $tournament, AuditLogger $audit): RedirectResponse
    {
        if ($tournament->finalized_at !== null || $tournament->canceled_at !== null) {
            return back()->with('error', 'Torneio encerrado ou cancelado não pode ser alterado.');
        }

        $validated = $this->validated($request);

        if ($tournament->entries()->exists()) {
            $locked = ['entry_fee_cents', 'starts_at'];
            // The form edits dates to the minute, so seconds never count as a change.
            $changed = array_filter($locked, fn (string $field): bool => $field === 'starts_at'
                ? ! $tournament->starts_at->startOfMinute()->equalTo(CarbonImmutable::parse($validated[$field])->startOfMinute())
                : (int) $tournament->getAttribute($field) !== (int) $validated[$field]);

            if ($changed !== []) {
                throw ValidationException::withMessages(['entry_fee_cents' => 'Já há inscritos: taxa e início não podem mais mudar.']);
            }
        }

        $tournament->update($validated);
        $audit->record('admin.tournament_updated', $tournament, $request->user()->id, ['changes' => $tournament->getChanges()]);

        return back()->with('status', "Torneio atualizado: {$tournament->title}.");
    }

    public function cancel(Request $request, Tournament $tournament, TournamentService $service): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:200']]);

        try {
            $service->cancel($tournament, $request->user()->id, $validated['reason']);
        } catch (TournamentRejected $rejected) {
            return back()->with('error', $rejected->getMessage());
        }

        return back()->with('status', "Torneio cancelado: {$tournament->title}. Inscrições devolvidas.");
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request): array
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:500'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at', 'after:now'],
            'entry_fee_cents' => ['required', 'integer', 'min:0', 'max:1000000'],
            'min_balance_cents' => ['required', 'integer', 'min:0', 'max:100000000'],
            'prize_pool_cents' => ['required', 'integer', 'min:0', 'max:100000000'],
            'prize_distribution_bps' => ['required', 'array', 'min:1', 'max:20'],
            'prize_distribution_bps.*' => ['required', 'integer', 'min:1', 'max:10000'],
            'max_participants' => ['nullable', 'integer', 'min:2', 'max:100000'],
        ], [
            'ends_at.after' => 'O fim precisa ser depois do início e no futuro.',
        ]);

        $total = array_sum($validated['prize_distribution_bps']);

        if ($total > 10_000) {
            throw ValidationException::withMessages(['prize_distribution_bps' => 'A soma das porcentagens não pode passar de 100%.']);
        }

        $sorted = $validated['prize_distribution_bps'];
        rsort($sorted);

        if ($sorted !== array_values($validated['prize_distribution_bps'])) {
            throw ValidationException::withMessages(['prize_distribution_bps' => 'Cada colocação precisa receber igual ou menos que a anterior.']);
        }

        $validated['prize_distribution_bps'] = array_values(array_map('intval', $validated['prize_distribution_bps']));

        return $validated;
    }
}
