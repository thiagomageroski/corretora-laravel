import { describe, expect, it } from 'vitest';
import { formatPrice, matchesAssetSearch, pairCurrencies, providerName } from './format';

describe('formatPrice', () => {
    it('shows the fifth decimal of currency pairs, which can decide a contract', () => {
        expect(formatPrice('1.0698900000')).toBe('1,06989');
        expect(formatPrice('1.0699000000')).toBe('1,06990');
        expect(formatPrice('51.2345600000')).toBe('51,23456');
        expect(formatPrice('0.8803100000')).toBe('0,880310');
    });

    it('keeps the decimals of larger prices', () => {
        expect(formatPrice('161.923')).toBe('161,9230');
        expect(formatPrice('75982.15')).toBe('75.982,15');
    });
});

describe('providerName', () => {
    it('names the forex provider', () => expect(providerName('forexlab')).toBe('Forex Lab'));
});

describe('pairCurrencies', () => {
    it('reads the currencies of a pair with or without the OTC mark', () => {
        expect(pairCurrencies('EUR/USD')).toEqual(['EUR', 'USD']);
        expect(pairCurrencies('EUR/USD (OTC)')).toEqual(['EUR', 'USD']);
    });
});

describe('matchesAssetSearch', () => {
    const pair = { symbol: 'EUR/USD', name: 'Euro / Dólar americano' };
    const otc = { symbol: 'EUR/USD (OTC)', name: 'Euro / Dólar americano' };

    it('finds a pair typed without the slash', () => {
        expect(matchesAssetSearch(pair, 'eurusd')).toBe(true);
        expect(matchesAssetSearch(otc, 'eurusd')).toBe(true);
        expect(matchesAssetSearch(otc, 'EUR USD OTC')).toBe(true);
    });

    it('still finds by name and leaves other pairs out', () => {
        expect(matchesAssetSearch(pair, 'dólar')).toBe(true);
        expect(matchesAssetSearch(pair, 'gbpusd')).toBe(false);
    });
});
