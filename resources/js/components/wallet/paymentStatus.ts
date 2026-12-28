import type { Deposit, Withdrawal } from '@/lib/types';
import { defineMessages, labelled, translator } from '@/lib/i18n';

const MESSAGES = defineMessages({
    pending: ['Aguardando pagamento', 'Awaiting payment', 'Esperando pago'],
    confirmed: ['Confirmado', 'Confirmed', 'Confirmado'],
    review: ['Em análise', 'Under review', 'En revisión'],
    notCompleted: ['Não concluído', 'Not completed', 'No completado'],
    expired: ['Expirado', 'Expired', 'Vencido'],
    refunded: ['Estornado', 'Refunded', 'Reembolsado'],
    chargedBack: ['Contestado', 'Disputed', 'Disputado'],
    sending: ['Enviando', 'Sending', 'Enviando'],
    processing: ['Em transferência', 'In transfer', 'En transferencia'],
    completed: ['Concluído', 'Completed', 'Completado'],
    failed: ['Falhou, valor devolvido', 'Failed, amount returned', 'Falló, monto devuelto'],
    rejected: ['Recusado, valor devolvido', 'Rejected, amount returned', 'Rechazado, monto devuelto'],
    canceled: ['Cancelado', 'Canceled', 'Cancelado'],
    payerMismatch: ['Pago por um CPF diferente do titular.', 'Paid by a CPF different from the account holder.', 'Pagado con un CPF distinto al del titular.'],
    amountMismatch: ['Valor pago diferente do cobrado.', 'Amount paid differs from the amount charged.', 'Monto pagado distinto del cobrado.'],
    currencyMismatch: ['Moeda diferente da cobrada.', 'Currency differs from the one charged.', 'Moneda distinta de la cobrada.'],
    awaitingCheck: ['Aguardando verificação.', 'Awaiting verification.', 'Esperando verificación.'],
});
const t = translator(MESSAGES);

export const DEPOSIT_STATUS: Record<Deposit['status'], { label: string; tone: string }> = {
    pending: labelled(() => t('pending'), { tone: 'text-demo' }),
    completed: labelled(() => t('confirmed'), { tone: 'text-up' }),
    review: labelled(() => t('review'), { tone: 'text-demo' }),
    failed: labelled(() => t('notCompleted'), { tone: 'text-down' }),
    expired: labelled(() => t('expired'), { tone: 'text-text-3' }),
    refunded: labelled(() => t('refunded'), { tone: 'text-down' }),
    charged_back: labelled(() => t('chargedBack'), { tone: 'text-down' }),
};

export const WITHDRAWAL_STATUS: Record<Withdrawal['status'], { label: string; tone: string }> = {
    requested: labelled(() => t('review'), { tone: 'text-demo' }),
    sending: labelled(() => t('sending'), { tone: 'text-info' }),
    processing: labelled(() => t('processing'), { tone: 'text-info' }),
    completed: labelled(() => t('completed'), { tone: 'text-up' }),
    failed: labelled(() => t('failed'), { tone: 'text-down' }),
    rejected: labelled(() => t('rejected'), { tone: 'text-down' }),
    canceled: labelled(() => t('canceled'), { tone: 'text-text-3' }),
};

const REVIEW_REASONS: Record<string, keyof typeof MESSAGES> = {
    payer_mismatch: 'payerMismatch',
    amount_mismatch: 'amountMismatch',
    currency_mismatch: 'currencyMismatch',
};

/** Why a deposit is waiting for a person to check it. */
export function reviewReason(deposit: Deposit): string {
    return t(REVIEW_REASONS[deposit.review_reason ?? ''] ?? 'awaitingCheck');
}
