import { dayKey, formatDate } from '@/lib/format';
import { defineMessages, translator } from '@/lib/i18n';

const t = translator(
    defineMessages({
        today: ['Hoje', 'Today', 'Hoy'],
        yesterday: ['Ontem', 'Yesterday', 'Ayer'],
    }),
);

export type Day<T> = { day: string; date: string | null; items: T[] };

/** Splits a list already in date order into the calendar days of the display time zone. */
export function groupByDay<T>(items: T[], dateOf: (item: T) => string | null): Day<T>[] {
    const days: Day<T>[] = [];

    for (const item of items) {
        const date = dateOf(item);
        const day = date ? dayKey(date) : '';
        const last = days.at(-1);

        if (last?.day === day) {
            last.items.push(item);
        } else {
            days.push({ day, date, items: [item] });
        }
    }

    return days;
}

/** "Hoje", "Ontem" or the date. */
export function dayLabel(date: string | null): string {
    if (!date) return '—';

    const day = dayKey(date);

    if (day === dayKey(new Date())) return t('today');
    if (day === dayKey(new Date(Date.now() - 86_400_000))) return t('yesterday');

    return formatDate(date);
}
