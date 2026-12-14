/** Digits the reais part of a typed amount takes: up to 99.999. */
export const AMOUNT_MAX_REAIS_DIGITS = 5;

/** Typed money ("1.234,56") in cents. */
export function parseCents(value: string): number {
    const cents = Math.round(Number(value.replace(/\./g, '').replace(',', '.')) * 100);

    return Number.isFinite(cents) ? cents : 0;
}

/** Cents as the amount fields show them: "1.234,56". */
export function typedAmount(cents: number): string {
    return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Money mask that fills from the cents up, as a bank app does: typing 1, 2, 3
 * reads "0,01", "0,12", "1,23". Only digits count, and once the reais part has
 * five digits (or `maxReaisDigits`) further ones are refused, so the field
 * keeps what it had.
 */
export function maskAmount(typed: string, previous: string, maxReaisDigits: number = AMOUNT_MAX_REAIS_DIGITS): string {
    const digits = typed.replace(/\D/g, '').replace(/^0+/, '');

    if (digits === '') return '';
    if (digits.length > maxReaisDigits + 2) return previous;

    return typedAmount(Number(digits));
}
