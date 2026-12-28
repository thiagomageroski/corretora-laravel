import { describe, expect, it } from 'vitest';
import { groupByDay } from '@/lib/days';
import { setDisplayTimezone } from '@/lib/format';

describe('groupByDay', () => {
    it('groups by the day in the display time zone, not in UTC', () => {
        setDisplayTimezone('America/Sao_Paulo');

        const days = groupByDay(['2026-11-09T01:00:00Z', '2026-11-08T12:00:00Z', '2026-11-08T02:00:00Z'], (date) => date);

        expect(days.map(({ day, items }) => [day, items.length])).toEqual([
            ['2026-11-08', 2],
            ['2026-11-07', 1],
        ]);
    });
});
