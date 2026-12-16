import { describe, expect, it } from 'vitest';
import en from './en';
import es from './es';
import { isLocale, translate } from './index';
import ptBR, { type MessageKey } from './pt_BR';

/** The "{name}" placeholders and "<tag>" markers of a message, sorted, so languages can be compared. */
function slots(message: string): string[] {
    return [...message.matchAll(/\{(\w+)\}|<(\w+)>/g)].map((match) => match[0]).sort();
}

describe('translate', () => {
    it('fills placeholders with values', () => {
        expect(translate('en', 'landing.table.showing', { shown: 8, total: 12 })).toBe('Showing 8 of 12 tradable cryptocurrencies.');
        expect(translate('es', 'landing.hero.payout', { percent: 85 })).toBe('Retorno de hasta 85%');
    });

    it('leaves a placeholder visible when its value is missing', () => {
        expect(translate('pt_BR', 'email.useSuggestion')).toBe('Usar {email}');
    });
});

describe('isLocale', () => {
    it('accepts only the offered languages', () => {
        expect(isLocale('pt_BR')).toBe(true);
        expect(isLocale('es')).toBe(true);
        expect(isLocale('fr')).toBe(false);
        expect(isLocale(undefined)).toBe(false);
    });
});

describe('dictionaries', () => {
    const keys = Object.keys(ptBR) as MessageKey[];

    it.each([
        ['en', en],
        ['es', es],
    ])('%s keeps the same placeholders and links as Portuguese', (_, dictionary) => {
        for (const key of keys) {
            expect(dictionary[key].trim(), key).not.toBe('');
            expect(slots(dictionary[key]), key).toEqual(slots(ptBR[key]));
        }
    });
});
