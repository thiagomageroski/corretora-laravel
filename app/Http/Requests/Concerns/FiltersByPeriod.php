<?php

namespace App\Http\Requests\Concerns;

use Carbon\CarbonImmutable;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

/**
 * Lets a list be limited to whole days in the client's time zone: "de" is the
 * first day and "ate" the last one, either of which may be left out.
 */
trait FiltersByPeriod
{
    /**
     * @return array<string, array<int, ValidationRule|string|object>>
     */
    protected function periodRules(): array
    {
        return [
            'de' => ['nullable', 'date_format:Y-m-d'],
            'ate' => ['nullable', 'date_format:Y-m-d', Rule::when($this->filled('de'), ['after_or_equal:de'])],
            'fuso' => ['nullable', 'string', 'timezone:all_with_bc'],
        ];
    }

    /**
     * The days as they were asked for, to show on the page.
     *
     * @return array{from: string|null, to: string|null}
     */
    public function period(): array
    {
        return ['from' => $this->validated('de'), 'to' => $this->validated('ate')];
    }

    /**
     * The first moment of the period.
     */
    public function from(): ?CarbonImmutable
    {
        return $this->startOfDay('de');
    }

    /**
     * The moment the last day ends, not included in the period.
     */
    public function until(): ?CarbonImmutable
    {
        return $this->startOfDay('ate', daysLater: 1);
    }

    private function startOfDay(string $field, int $daysLater = 0): ?CarbonImmutable
    {
        $day = $this->validated($field);

        return $day === null ? null : CarbonImmutable::parse($day, $this->timezone())->addDays($daysLater)->startOfDay()->utc();
    }

    /**
     * The browser only says its time zone, used when the account follows the device.
     */
    private function timezone(): string
    {
        $preferred = $this->user()->preference->toPreferences()['timezone'];

        return $preferred !== 'auto' ? $preferred : ($this->validated('fuso') ?? 'America/Sao_Paulo');
    }
}
