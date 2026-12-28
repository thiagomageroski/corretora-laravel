/** Calendar days as "2026-12-11", both included. Null leaves that side open. */
export type Period = { from: string | null; to: string | null };

export type PeriodPreset = 'all' | 'today' | '7d' | '30d' | '90d';

export const PERIOD_PRESETS: PeriodPreset[] = ['all', 'today', '7d', '30d', '90d'];

const DAYS: Record<Exclude<PeriodPreset, 'all'>, number> = { today: 1, '7d': 7, '30d': 30, '90d': 90 };

/** The days a preset covers, counting today as the last one. */
export function presetPeriod(preset: PeriodPreset, today: string): Period {
    if (preset === 'all') return { from: null, to: null };

    // Counted at noon UTC, so no change of clock can move the date.
    const from = new Date(`${today}T12:00:00Z`);
    from.setUTCDate(from.getUTCDate() - (DAYS[preset] - 1));

    return { from: from.toISOString().slice(0, 10), to: today };
}

/** The preset a period corresponds to today, or null when the days were picked by hand. */
export function matchingPreset(period: Period, today: string): PeriodPreset | null {
    return PERIOD_PRESETS.find((preset) => {
        const { from, to } = presetPeriod(preset, today);

        return from === period.from && to === period.to;
    }) ?? null;
}

/** A period as the server reads it. The days are those of this browser unless the account has its own time zone. */
export function periodQuery({ from, to }: Period): Record<string, string> {
    if (!from && !to) return {};

    return { ...(from && { de: from }), ...(to && { ate: to }), fuso: Intl.DateTimeFormat().resolvedOptions().timeZone };
}
