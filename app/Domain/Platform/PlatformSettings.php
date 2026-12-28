<?php

namespace App\Domain\Platform;

use App\Domain\Audit\AuditLogger;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Platform settings an administrator can change at runtime. Values live in
 * the platform_settings table and override config/platform.php for every
 * request; settings never changed keep the configured defaults.
 */
class PlatformSettings
{
    /**
     * Editable settings: form field => where it lives under config('platform') and its bounds.
     *
     * @var array<string, array{path: string, type: 'bool'|'cents'|'int'|'durations', min?: int, max?: int}>
     */
    public const FIELDS = [
        'real_money_enabled' => ['path' => 'real_money_enabled', 'type' => 'bool'],
        'real_forex_enabled' => ['path' => 'real_forex_enabled', 'type' => 'bool'],
        'min_deposit_cents' => ['path' => 'real.min_deposit_cents', 'type' => 'cents', 'min' => 100, 'max' => 100_000_000],
        'max_deposit_cents' => ['path' => 'real.max_deposit_cents', 'type' => 'cents', 'min' => 100, 'max' => 100_000_000],
        'max_pending_deposits' => ['path' => 'real.max_pending_deposits', 'type' => 'int', 'min' => 1, 'max' => 10],
        'min_withdrawal_cents' => ['path' => 'real.min_withdrawal_cents', 'type' => 'cents', 'min' => 100, 'max' => 100_000_000],
        'max_withdrawal_cents' => ['path' => 'real.max_withdrawal_cents', 'type' => 'cents', 'min' => 100, 'max' => 100_000_000],
        'daily_withdrawal_limit_cents' => ['path' => 'real.daily_withdrawal_limit_cents', 'type' => 'cents', 'min' => 100, 'max' => 1_000_000_000],
        'auto_approve_withdrawal_max_cents' => ['path' => 'real.auto_approve_withdrawal_max_cents', 'type' => 'cents', 'min' => 0, 'max' => 100_000_000],
        'require_payer_match' => ['path' => 'real.require_payer_match', 'type' => 'bool'],
        'withdrawal_fee_paid_by_user' => ['path' => 'real.withdrawal_fee_paid_by_user', 'type' => 'bool'],
        'min_stake_cents' => ['path' => 'trading.min_stake_cents', 'type' => 'cents', 'min' => 100, 'max' => 10_000_000],
        'max_stake_cents' => ['path' => 'trading.max_stake_cents', 'type' => 'cents', 'min' => 100, 'max' => 10_000_000],
        'max_open_positions' => ['path' => 'trading.max_open_positions', 'type' => 'int', 'min' => 1, 'max' => 100],
        'default_payout_bps' => ['path' => 'trading.default_payout_bps', 'type' => 'int', 'min' => 1_000, 'max' => 9_500],
        'durations_seconds' => ['path' => 'trading.durations_seconds', 'type' => 'durations'],
        'demo_initial_balance_cents' => ['path' => 'demo.initial_balance_cents', 'type' => 'cents', 'min' => 100, 'max' => 10_000_000],
        'legal_company_name' => ['path' => 'legal.company_name', 'type' => 'text', 'max' => 120],
        'legal_company_document' => ['path' => 'legal.company_document', 'type' => 'text', 'max' => 32],
        'legal_address' => ['path' => 'legal.address', 'type' => 'text', 'max' => 240],
        'legal_contact_email' => ['path' => 'legal.contact_email', 'type' => 'email', 'max' => 120],
        'legal_privacy_email' => ['path' => 'legal.privacy_email', 'type' => 'email', 'max' => 120],
    ];

    /**
     * Deposit bonus settings, edited on the admin Promotions page rather than
     * on the settings page.
     *
     * @var array<string, array{path: string, type: 'int'|'levels', min?: int, max?: int}>
     */
    public const BONUS_FIELDS = [
        'bonus_rollover_multiplier' => ['path' => 'bonus.rollover_multiplier', 'type' => 'int', 'min' => 1, 'max' => 50],
        'bonus_coupon_days' => ['path' => 'bonus.coupon_days', 'type' => 'int', 'min' => 1, 'max' => 365],
        'bonus_levels' => ['path' => 'bonus.levels', 'type' => 'levels'],
    ];

    /** Expiry times that settlement supports. */
    public const DURATION_CHOICES = [60, 120, 300, 600, 900, 1800, 3600];

    private const CACHE_KEY = 'platform-settings:v1';

    public function __construct(private AuditLogger $audit) {}

    /**
     * Puts the stored values over the configuration. Before the table exists
     * (a fresh install, the first migration) the defaults simply stay.
     */
    public function apply(): void
    {
        try {
            $stored = Cache::rememberForever(self::CACHE_KEY, fn (): array => DB::table('platform_settings')->pluck('value', 'key')
                ->map(fn (string $json): mixed => json_decode($json, true))
                ->all());
        } catch (QueryException) {
            return;
        }

        $fields = self::fields();

        foreach ($stored as $field => $value) {
            if (! isset($fields[$field])) {
                continue;
            }

            $path = 'platform.'.$fields[$field]['path'];

            // Stored levels go over the configured ones, so a level or a key
            // added to the configuration later still shows up.
            config([$path => $fields[$field]['type'] === 'levels' ? array_replace_recursive((array) config($path), (array) $value) : $value]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function current(): array
    {
        return collect(self::FIELDS)->map(fn (array $field): mixed => config('platform.'.$field['path']))->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function bonus(): array
    {
        return collect(self::BONUS_FIELDS)->map(fn (array $field): mixed => config('platform.'.$field['path']))->all();
    }

    /**
     * @return array<string, array{path: string, type: string, min?: int, max?: int}>
     */
    private static function fields(): array
    {
        return self::FIELDS + self::BONUS_FIELDS;
    }

    /**
     * Saves the given values and returns what changed, as field => [before, after].
     *
     * @param  array<string, mixed>  $values
     * @return array<string, array{0: mixed, 1: mixed}>
     */
    public function update(array $values, User $actor): array
    {
        $fields = self::fields();
        $before = [...$this->current(), ...$this->bonus()];
        $changes = [];

        DB::transaction(function () use ($values, $fields, $before, $actor, &$changes): void {
            foreach ($values as $field => $value) {
                if (! isset($fields[$field])) {
                    continue;
                }

                $value = $this->normalize($fields[$field]['type'], $value);

                if ($value === $before[$field]) {
                    continue;
                }

                $changes[$field] = [$before[$field], $value];
                DB::table('platform_settings')->updateOrInsert(
                    ['key' => $field],
                    ['value' => json_encode($value), 'updated_by' => $actor->id, 'updated_at' => now(), 'created_at' => now()],
                );
            }
        });

        Cache::forget(self::CACHE_KEY);
        $this->apply();

        if ($changes !== []) {
            $this->audit->record('platform.settings_updated', null, $actor->id, ['changes' => $changes]);
        }

        return $changes;
    }

    private function normalize(string $type, mixed $value): mixed
    {
        return match ($type) {
            'bool' => (bool) $value,
            'durations' => collect((array) $value)->map(fn (mixed $seconds): int => (int) $seconds)->unique()->sort()->values()->all(),
            // A cleared field stores null, so the pages leave it out.
            'text', 'email' => trim((string) $value) === '' ? null : trim((string) $value),
            'levels' => collect((array) $value)->map(fn (array $level): array => [
                'name' => trim((string) $level['name']),
                'prefix' => strtoupper(trim((string) $level['prefix'])),
                'bonus_bps' => (int) $level['bonus_bps'],
                'max_bonus_cents' => (int) $level['max_bonus_cents'],
                'min_deposit_cents' => (int) $level['min_deposit_cents'],
                'deposited_cents' => (int) $level['deposited_cents'],
                'volume_cents' => (int) $level['volume_cents'],
                'enabled' => (bool) $level['enabled'],
            ])->all(),
            default => (int) $value,
        };
    }
}
