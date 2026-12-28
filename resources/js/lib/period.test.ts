import { describe, expect, it } from 'vitest';
import { matchingPreset, periodQuery, presetPeriod } from '@/lib/period';

describe('presetPeriod', () => {
    it('counts today as one of the days, across months and years', () => {
        expect(presetPeriod('today', '2027-01-03')).toEqual({ from: '2027-01-03', to: '2027-01-03' });
        expect(presetPeriod('7d', '2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
        expect(presetPeriod('all', '2027-01-03')).toEqual({ from: null, to: null });
    });
});

describe('periodQuery', () => {
    it('sends only the sides that were chosen, with the time zone they are in', () => {
        expect(periodQuery({ from: null, to: null })).toEqual({});
        expect(periodQuery({ from: '2026-11-01', to: null })).toEqual({ de: '2026-11-01', fuso: expect.any(String) });
    });
});

describe('matchingPreset', () => {
    it('recognises a preset and leaves other days as picked by hand', () => {
        expect(matchingPreset(presetPeriod('30d', '2026-12-28'), '2026-12-28')).toBe('30d');
        expect(matchingPreset({ from: null, to: null }, '2026-12-28')).toBe('all');
        expect(matchingPreset({ from: '2026-11-01', to: '2026-11-30' }, '2026-12-28')).toBeNull();
        expect(matchingPreset({ from: '2026-11-01', to: null }, '2026-12-28')).toBeNull();
    });
});
