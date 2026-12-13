import { describe, expect, it } from 'vitest';
import { maskAmount, parseCents, typedAmount } from './money';

describe('amount mask', () => {
    it('fills from the cents up as digits are typed', () => {
        let value = '';
        const seen: string[] = [];

        for (const digit of '123456') {
            value = maskAmount(value + digit, value);
            seen.push(value);
        }

        expect(seen).toEqual(['0,01', '0,12', '1,23', '12,34', '123,45', '1.234,56']);
    });

    it('ignores letters and refuses a sixth digit in the reais', () => {
        expect(maskAmount('12a', '0,12')).toBe('0,12');
        expect(maskAmount('99.999,999', '99.999,99')).toBe('99.999,99');
        expect(maskAmount('', '1,00')).toBe('');
    });

    it('steps back one place when a digit is erased', () => {
        expect(maskAmount('1.234,5', '1.234,56')).toBe('123,45');
    });

    it('reads back what it shows', () => {
        expect(typedAmount(500_000)).toBe('5.000,00');
        expect(parseCents('5.000,00')).toBe(500_000);
        expect(parseCents('')).toBe(0);
    });
});
