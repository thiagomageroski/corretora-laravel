import { describe, expect, it } from 'vitest';
import { balanceEffect, type Transaction } from '@/lib/transactions';
import type { Deposit, Withdrawal } from '@/lib/types';

const deposit = (status: Deposit['status'], created_at = '2026-11-08T12:00:00Z') => ({ kind: 'deposit', deposit: { id: created_at, amount_cents: 5_000, status, created_at } }) as Transaction;
const withdrawal = (status: Withdrawal['status']) => ({ kind: 'withdrawal', withdrawal: { id: status, amount_cents: 5_000, status, created_at: null } }) as Transaction;

describe('balanceEffect', () => {
    it('counts a deposit only once it is credited', () => {
        expect(balanceEffect(deposit('completed'))).toBe(5_000);
        expect((['pending', 'review', 'failed', 'expired', 'refunded', 'charged_back'] as const).map((status) => balanceEffect(deposit(status)))).toEqual([null, null, null, null, null, null]);
    });

    it('takes a withdrawal out of the balance unless its amount came back', () => {
        expect((['requested', 'sending', 'processing', 'completed'] as const).map((status) => balanceEffect(withdrawal(status)))).toEqual([-5_000, -5_000, -5_000, -5_000]);
        expect((['failed', 'rejected', 'canceled'] as const).map((status) => balanceEffect(withdrawal(status)))).toEqual([null, null, null]);
    });

    it('keeps the sign of a ledger movement', () => {
        expect(balanceEffect({ kind: 'entry', entry: { id: 1, type: 'tournament_fee', amount_cents: -2_000, reason: null, created_at: null } })).toBe(-2_000);
    });
});
