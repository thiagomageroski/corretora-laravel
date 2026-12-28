import type { Deposit, Withdrawal } from '@/lib/types';

/** A movement recorded only in the ledger: a bonus, a tournament payment or an adjustment. */
export type TransactionEntry = { id: number; type: string; amount_cents: number; reason: string | null; created_at: string | null };

export type Transaction = { kind: 'deposit'; deposit: Deposit } | { kind: 'withdrawal'; withdrawal: Withdrawal } | { kind: 'entry'; entry: TransactionEntry };

export function transactionDate(transaction: Transaction): string | null {
    if (transaction.kind === 'deposit') return transaction.deposit.created_at;
    if (transaction.kind === 'withdrawal') return transaction.withdrawal.created_at;

    return transaction.entry.created_at;
}

export function transactionKey(transaction: Transaction): string {
    if (transaction.kind === 'deposit') return `deposit-${transaction.deposit.id}`;
    if (transaction.kind === 'withdrawal') return `withdrawal-${transaction.withdrawal.id}`;

    return `entry-${transaction.entry.id}`;
}

/**
 * What a transaction did to the balance, with its sign. Null when it did
 * nothing in the end: a deposit that was not credited or was taken back, or a
 * withdrawal whose amount returned.
 */
export function balanceEffect(transaction: Transaction): number | null {
    if (transaction.kind === 'deposit') return transaction.deposit.status === 'completed' ? transaction.deposit.amount_cents : null;

    if (transaction.kind === 'withdrawal') {
        return ['failed', 'rejected', 'canceled'].includes(transaction.withdrawal.status) ? null : -transaction.withdrawal.amount_cents;
    }

    return transaction.entry.amount_cents;
}
