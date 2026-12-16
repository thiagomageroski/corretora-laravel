import { router } from '@inertiajs/react';
import { ArrowDownToLine, ArrowUpFromLine, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, PanelHeader } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { formatCents, formatDateTime } from '@/lib/format';
import type { Deposit, Withdrawal } from '@/lib/types';
import { useToasts } from '@/stores/toasts';
import { useWallet } from '@/stores/wallet';
import { defineMessages, labelled, translator } from '@/lib/i18n';

export const MESSAGES = defineMessages({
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
    withdrawalCanceled: ['Saque cancelado', 'Withdrawal canceled', 'Retiro cancelado'],
    backToBalance: ['O valor voltou para o saldo disponível.', 'The amount went back to your available balance.', 'El monto volvió a tu saldo disponible.'],
    cancelFailed: ['Não foi possível cancelar.', 'Could not cancel.', 'No se pudo cancelar.'],
    title: ['Depósitos e saques', 'Deposits and withdrawals', 'Depósitos y retiros'],
    empty: ['Nenhum depósito ou saque ainda', 'No deposits or withdrawals yet', 'Ningún depósito o retiro aún'],
    type: ['Tipo', 'Type', 'Tipo'],
    date: ['Data', 'Date', 'Fecha'],
    status: ['Situação', 'Status', 'Estado'],
    amount: ['Valor', 'Amount', 'Monto'],
    deposit: ['Depósito PIX', 'PIX deposit', 'Depósito PIX'],
    withdrawal: ['Saque PIX', 'PIX withdrawal', 'Retiro PIX'],
    cancel: ['Cancelar', 'Cancel', 'Cancelar'],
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

type Row = { key: string; kind: 'deposit' | 'withdrawal'; created_at: string | null; amount_cents: number; status: { label: string; tone: string }; detail: string | null; cancelable: string | null };

export function PaymentHistory({ deposits, withdrawals }: { deposits: Deposit[]; withdrawals: Withdrawal[] }) {
    const push = useToasts((state) => state.push);
    const refreshWallet = useWallet((state) => state.refresh);
    const [canceling, setCanceling] = useState<string | null>(null);

    const rows: Row[] = [
        ...deposits.map((deposit) => ({
            key: `d-${deposit.id}`,
            kind: 'deposit' as const,
            created_at: deposit.created_at,
            amount_cents: deposit.amount_cents,
            status: DEPOSIT_STATUS[deposit.status],
            detail: deposit.status === 'review' ? t(REVIEW_REASONS[deposit.review_reason ?? ''] ?? 'awaitingCheck') : deposit.status === 'failed' ? deposit.failure_reason : null,
            cancelable: null,
        })),
        ...withdrawals.map((withdrawal) => ({
            key: `w-${withdrawal.id}`,
            kind: 'withdrawal' as const,
            created_at: withdrawal.created_at,
            amount_cents: withdrawal.amount_cents,
            status: WITHDRAWAL_STATUS[withdrawal.status],
            detail: [`PIX ${withdrawal.pix_key_masked}`, withdrawal.received_cents !== null ? `recebido ${formatCents(withdrawal.received_cents)}` : null, withdrawal.status === 'failed' ? withdrawal.failure_reason : null]
                .filter(Boolean)
                .join(' · '),
            cancelable: withdrawal.status === 'requested' ? withdrawal.id : null,
        })),
    ].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));

    const cancel = async (id: string) => {
        setCanceling(id);

        try {
            await api(`/withdrawals/${id}`, { method: 'DELETE' });
            push({ tone: 'neutral', title: t('withdrawalCanceled'), detail: t('backToBalance') });
            await refreshWallet();
            router.reload({ only: ['entries', 'withdrawals', 'wallet', 'realAccount', 'activeWallet'] });
        } catch (exception) {
            push({ tone: 'down', title: exception instanceof ApiError ? exception.message : t('cancelFailed') });
        } finally {
            setCanceling(null);
        }
    };

    return (
        <section className="panel overflow-hidden">
            <PanelHeader title={t('title')} />
            {rows.length === 0 ? (
                <EmptyState icon={<ReceiptText size={18} aria-hidden="true" />} title={t('empty')} />
            ) : (
                <div className="thin-scroll overflow-x-auto">
                    <table className="data-table min-w-[640px]">
                        <thead>
                            <tr>
                                <th>{t('type')}</th>
                                <th>{t('date')}</th>
                                <th>{t('status')}</th>
                                <th data-align="right">{t('amount')}</th>
                                <th data-align="right" />
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.key}>
                                    <td>
                                        <span className="flex items-center gap-2.5 font-medium">
                                            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-ink-800">
                                                {row.kind === 'deposit' ? <ArrowDownToLine size={15} className="text-up" aria-hidden="true" /> : <ArrowUpFromLine size={15} className="text-text-2" aria-hidden="true" />}
                                            </span>
                                            <span>
                                                {row.kind === 'deposit' ? t('deposit') : t('withdrawal')}
                                                {row.detail && <span className="block text-[11px] font-normal text-text-3">{row.detail}</span>}
                                            </span>
                                        </span>
                                    </td>
                                    <td className="numeric text-xs text-text-2">{formatDateTime(row.created_at)}</td>
                                    <td className={`text-xs font-semibold ${row.status.tone}`}>{row.status.label}</td>
                                    <td data-align="right" className="numeric">
                                        {formatCents(row.amount_cents)}
                                    </td>
                                    <td data-align="right">
                                        {row.cancelable && (
                                            <button type="button" className="btn btn-ghost btn-sm" disabled={canceling === row.cancelable} onClick={() => void cancel(row.cancelable as string)}>
                                                {t('cancel')}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
