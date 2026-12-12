<?php

namespace App\Http\Controllers\Admin;

use App\Domain\Audit\AuditLogger;
use App\Domain\Platform\PlatformSettings;
use App\Domain\Promotions\LoyaltyCoupons;
use App\Enums\DepositStatus;
use App\Http\Controllers\Controller;
use App\Models\BonusGrant;
use App\Models\Deposit;
use App\Models\Promotion;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Deposit bonus coupons. Changing a coupon affects deposits made afterwards;
 * bonuses already granted keep the amount and volume they were granted with.
 */
class PromotionController extends Controller
{
    public function index(): Response
    {
        $promotions = Promotion::query()
            ->whereNull('user_id')
            ->withCount([
                'grants',
                'grants as active_grants_count' => fn ($query) => $query->where('status', BonusGrant::STATUS_ACTIVE),
            ])
            ->withSum('grants as granted_cents', 'bonus_cents')
            ->latest('id')
            ->paginate(30)
            ->through(fn (Promotion $promotion): array => [
                'id' => $promotion->id,
                'code' => $promotion->code,
                'title' => $promotion->title,
                'description' => $promotion->description,
                'bonus_bps' => $promotion->bonus_bps,
                'max_bonus_cents' => $promotion->max_bonus_cents,
                'min_deposit_cents' => $promotion->min_deposit_cents,
                'starts_at' => $promotion->starts_at?->toIso8601ZuluString(),
                'ends_at' => $promotion->ends_at?->toIso8601ZuluString(),
                'max_redemptions' => $promotion->max_redemptions,
                'is_public' => $promotion->is_public,
                'is_active' => $promotion->is_active,
                'running' => $promotion->isRunning(),
                'redemptions' => $promotion->grants_count,
                'active_grants' => $promotion->active_grants_count,
                'granted_cents' => (int) $promotion->granted_cents,
            ]);

        return Inertia::render('Admin/Promotions', [
            'promotions' => $promotions,
            'loyalty' => $this->loyaltySummary(),
            'rolloverMultiplier' => (int) config('platform.bonus.rollover_multiplier'),
            'couponDays' => (int) config('platform.bonus.coupon_days'),
        ]);
    }

    public function store(Request $request, AuditLogger $audit): RedirectResponse
    {
        $validated = $this->validated($request);
        $promotion = Promotion::query()->create([...$validated, 'created_by' => $request->user()->id]);
        $audit->record('admin.promotion_created', $promotion, $request->user()->id, $validated);

        return back()->with('status', "Cupom {$promotion->code} criado.");
    }

    public function update(Request $request, Promotion $promotion, AuditLogger $audit): RedirectResponse
    {
        // Personal coupons follow the loyalty levels and are not edited by hand.
        abort_if($promotion->isPersonal(), 404);

        $promotion->update($this->validated($request, $promotion));
        $audit->record('admin.promotion_updated', $promotion, $request->user()->id, ['changes' => $promotion->getChanges()]);

        return back()->with('status', "Cupom {$promotion->code} atualizado.");
    }

    /**
     * Edit the automatic coupons: each level's bonus, limits, what unlocks it
     * and whether it is on, plus the volume and validity shared by every
     * coupon. With apply_to_issued, coupons already handed out and not used
     * yet (nor held by a PIX awaiting payment) take the new bonus and limits.
     */
    public function updateLevels(Request $request, PlatformSettings $settings, AuditLogger $audit): RedirectResponse
    {
        $tiers = array_keys(config('platform.bonus.levels'));

        $request->merge(['levels' => collect((array) $request->input('levels'))
            ->map(fn (mixed $level): mixed => is_array($level) ? [...$level, 'prefix' => strtoupper(trim((string) ($level['prefix'] ?? '')))] : $level)
            ->all()]);

        $validated = $request->validate([
            'rollover_multiplier' => ['required', 'integer', 'min:1', 'max:50'],
            'coupon_days' => ['required', 'integer', 'min:1', 'max:365'],
            'apply_to_issued' => ['required', 'boolean'],
            'levels' => ['required', 'array:'.implode(',', $tiers), 'size:'.count($tiers)],
            'levels.*.name' => ['required', 'string', 'min:2', 'max:24'],
            'levels.*.prefix' => ['required', 'string', 'regex:/^[A-Z0-9]{3,16}$/', 'distinct'],
            'levels.*.bonus_bps' => ['required', 'integer', 'min:100', 'max:30000'],
            'levels.*.max_bonus_cents' => ['required', 'integer', 'min:100', 'max:10000000'],
            'levels.*.min_deposit_cents' => ['required', 'integer', 'min:0', 'max:10000000'],
            'levels.*.deposited_cents' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'levels.*.volume_cents' => ['required', 'integer', 'min:0', 'max:10000000000'],
            'levels.*.enabled' => ['required', 'boolean'],
        ], [
            'levels.*.prefix.regex' => 'Use de 3 a 16 letras ou números, sem espaço.',
            'levels.*.prefix.distinct' => 'Cada nível precisa de um prefixo diferente.',
            'levels.*.bonus_bps.max' => 'O bônus vai até 300%.',
        ]);

        $changes = $settings->update([
            'bonus_rollover_multiplier' => $validated['rollover_multiplier'],
            'bonus_coupon_days' => $validated['coupon_days'],
            'bonus_levels' => collect($tiers)->mapWithKeys(fn (string $tier): array => [$tier => $validated['levels'][$tier]])->all(),
        ], $request->user());

        $updated = $validated['apply_to_issued'] ? $this->applyToIssued() : 0;

        if ($updated > 0) {
            $audit->record('admin.loyalty_coupons_updated', null, $request->user()->id, ['coupons' => $updated]);
        }

        if ($changes === [] && $updated === 0) {
            return back()->with('status', 'Nada mudou.');
        }

        return back()->with('status', 'Cupons automáticos salvos.'.($updated > 0 ? " {$updated} cupom(ns) já emitido(s) atualizado(s)." : ''));
    }

    /**
     * Bring the level's bonus and limits to personal coupons not used yet,
     * still valid and not held by a PIX awaiting payment.
     */
    private function applyToIssued(): int
    {
        $held = Deposit::query()->whereNotNull('promotion_id')->where('status', DepositStatus::Pending)->where('expires_at', '>', now())->pluck('promotion_id');
        $updated = 0;

        foreach (config('platform.bonus.levels') as $tier => $level) {
            $values = [
                ...LoyaltyCoupons::texts($tier, $level),
                'bonus_bps' => $level['bonus_bps'],
                'max_bonus_cents' => $level['max_bonus_cents'],
                'min_deposit_cents' => $level['min_deposit_cents'],
                'rollover_multiplier' => (int) config('platform.bonus.rollover_multiplier'),
                'is_active' => (bool) $level['enabled'],
            ];

            $updated += Promotion::query()
                ->where('tier', $tier)
                ->whereNotNull('user_id')
                ->where('ends_at', '>', now())
                ->whereDoesntHave('grants')
                ->whereNotIn('id', $held)
                // Only coupons that actually change, so the count means something.
                ->where(function ($query) use ($values): void {
                    foreach ($values as $column => $value) {
                        $query->orWhere($column, '!=', $value);
                    }
                })
                ->update([...$values, 'updated_at' => now()]);
        }

        return $updated;
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, ?Promotion $promotion = null): array
    {
        $request->merge(['code' => Promotion::normalizeCode((string) $request->input('code'))]);

        $validated = $request->validate([
            'code' => ['required', 'string', 'min:3', 'max:32', 'regex:/^[A-Z0-9_-]+$/', Rule::unique('promotions', 'code')->ignore($promotion?->id)],
            'title' => ['required', 'string', 'max:80'],
            'description' => ['nullable', 'string', 'max:500'],
            'bonus_bps' => ['required', 'integer', 'min:100', 'max:30000'],
            'max_bonus_cents' => ['required', 'integer', 'min:100', 'max:10000000'],
            'min_deposit_cents' => ['required', 'integer', 'min:0', 'max:10000000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'max_redemptions' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'is_public' => ['required', 'boolean'],
            'is_active' => ['required', 'boolean'],
        ], [
            'code.regex' => 'Use só letras, números, hífen e sublinhado.',
            'code.unique' => 'Já existe um cupom com este código.',
            'bonus_bps.max' => 'O bônus vai até 300%.',
        ]);

        return [...$validated, 'rollover_multiplier' => (int) config('platform.bonus.rollover_multiplier')];
    }

    /**
     * How many personal coupons each loyalty level issued, how many were used
     * and how much bonus they gave.
     *
     * @return list<array{tier: string, name: string, prefix: string, bonus_bps: int, max_bonus_cents: int, min_deposit_cents: int, deposited_cents: int, volume_cents: int, enabled: bool, issued: int, used: int, granted_cents: int}>
     */
    private function loyaltySummary(): array
    {
        $issued = Promotion::query()->whereNotNull('user_id')->selectRaw('tier, COUNT(*) AS total')->groupBy('tier')->pluck('total', 'tier');
        $grants = BonusGrant::query()
            ->join('promotions', 'promotions.id', '=', 'bonus_grants.promotion_id')
            ->whereNotNull('promotions.user_id')
            ->selectRaw('promotions.tier AS tier, COUNT(*) AS used, COALESCE(SUM(bonus_grants.bonus_cents), 0) AS granted')
            ->groupBy('promotions.tier')
            ->get()
            ->keyBy('tier');

        return collect(config('platform.bonus.levels'))->map(fn (array $level, string $tier): array => [
            'tier' => $tier,
            'name' => $level['name'],
            'prefix' => $level['prefix'],
            'bonus_bps' => $level['bonus_bps'],
            'max_bonus_cents' => $level['max_bonus_cents'],
            'min_deposit_cents' => $level['min_deposit_cents'],
            'deposited_cents' => $level['deposited_cents'],
            'volume_cents' => $level['volume_cents'],
            'enabled' => (bool) ($level['enabled'] ?? true),
            'issued' => (int) ($issued[$tier] ?? 0),
            'used' => (int) ($grants[$tier]->used ?? 0),
            'granted_cents' => (int) ($grants[$tier]->granted ?? 0),
        ])->values()->all();
    }
}
