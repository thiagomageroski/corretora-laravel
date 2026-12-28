import { router } from '@inertiajs/react';
import { ArrowDownToLine, ArrowUpFromLine, Gift, ReceiptText, RotateCcw, SlidersHorizontal, Sparkles, Trophy, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { DayList, EmptyState, StatusPill } from '@/components/ui';
import { DEPOSIT_STATUS, reviewReason, WITHDRAWAL_STATUS } from '@/components/wallet/paymentStatus';
import { ApiError, api } from '@/lib/api';
import { ENTRY_LABELS, formatCents, formatSignedCents, formatTime } from '@/lib/format';
import { balanceEffect, transactionDate, transactionKey, type Transaction } from '@/lib/transactions';
import { useToasts } from '@/stores/toasts';
import { useWallet } from '@/stores/wallet';
import { defineMessages, translator } from '@/lib/i18n';

const MESSAGES = defineMessages({
    deposit: ['Depósito PIX', 'PIX deposit', 'Depósito PIX'],
    withdrawal: ['Saque PIX', 'PIX withdrawal', 'Retiro PIX'],
    received: ['recebido {amount}', '{amount} received', 'recibido {amount}'],
    coupon: ['cupom {code}', 'coupon {code}', 'cupón {code}'],
    done: ['Concluído', 'Completed', 'Completado'],
    cancel: ['Cancelar saque', 'Cancel withdrawal', 'Cancelar retiro'],
    withdrawalCanceled: ['Saque cancelado', 'Withdrawal canceled', 'Retiro cancelado'],
    backToBalance: ['O valor voltou para o saldo disponível.', 'The amount went back to your available balance.', 'El monto volvió a tu saldo disponible.'],
    cancelFailed: ['Não foi possível cancelar.', 'Could not cancel.', 'No se pudo cancelar.'],
    empty: ['Nenhuma transação ainda', 'No transactions yet', 'Ninguna transacción aún'],
    emptyText: ['Seus depósitos, saques e bônus aparecem aqui.', 'Your deposits, withdrawals and bonuses appear here.', 'Tus depósitos, retiros y bonos aparecen aquí.'],
    emptyFilter: ['Nenhuma transação com esses filtros', 'No transactions with these filters', 'Ninguna transacción con estos filtros'],
});
const t = translator(MESSAGES);

const ENTRY_ICONS: Record<string, LucideIcon> = {
    demo_grant: Sparkles,
    demo_reset: RotateCcw,
    bonus_credit: Gift,
    bonus_forfeit: Gift,
    tournament_fee: Trophy,
    tournament_refund: Trophy,
    tournament_prize: Trophy,
};

/** The ledger's note on these repeats the title, so only the others show it. */
const ENTRIES_WITHOUT_NOTE = ['demo_grant', 'demo_reset'];

type Row = { icon: LucideIcon; title: string; details: (string | null)[]; status: { label: string; tone: string }; amountCents: number };

function describe(transaction: Transaction): Row {
    if (transaction.kind === 'deposit') {
        const { deposit } = transaction;

        return {
            icon: ArrowDownToLine,
            title: t('deposit'),
            details: [deposit.coupon ? t('coupon', { code: deposit.coupon }) : null, deposit.status === 'review' ? reviewReason(deposit) : deposit.status === 'failed' ? deposit.failure_reason : null],
            status: DEPOSIT_STATUS[deposit.status],
            amountCents: deposit.amount_cents,
        };
    }

    if (transaction.kind === 'withdrawal') {
        const { withdrawal } = transaction;

        return {
            icon: ArrowUpFromLine,
            title: t('withdrawal'),
            details: [
                withdrawal.pix_key_masked,
                withdrawal.received_cents !== null ? t('received', { amount: formatCents(withdrawal.received_cents) }) : null,
                withdrawal.status === 'failed' ? withdrawal.failure_reason : null,
            ],
            status: WITHDRAWAL_STATUS[withdrawal.status],
            amountCents: withdrawal.amount_cents,
        };
    }

    const { entry } = transaction;

    return {
        icon: ENTRY_ICONS[entry.type] ?? SlidersHorizontal,
        title: ENTRY_LABELS[entry.type] ?? entry.type,
        details: [ENTRIES_WITHOUT_NOTE.includes(entry.type) ? null : entry.reason],
        status: { label: t('done'), tone: 'text-up' },
        amountCents: entry.amount_cents,
    };
}

function TransactionRow({ transaction, canceling, onCancel }: { transaction: Transaction; canceling: boolean; onCancel: (withdrawalId: string) => void }) {
    const { icon: Icon, title, details, status, amountCents } = describe(transaction);
    const effect = balanceEffect(transaction);
    const date = transactionDate(transaction);
    const cancelableId = transaction.kind === 'withdrawal' && transaction.withdrawal.status === 'requested' ? transaction.withdrawal.id : null;

    return (
        <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 transition-colors hover:bg-white/[0.018] sm:grid-cols-[auto_minmax(0,1fr)_auto_130px] sm:gap-x-4 sm:px-5">
            <span className={`relative grid size-10 shrink-0 place-items-center rounded-xl ${effect === null ? 'text-text-3' : effect < 0 ? 'text-text-1' : 'text-up'}`}>
                <span className="absolute inset-0 rounded-xl bg-current opacity-10" />
                <Icon size={17} className="relative" aria-hidden="true" />
            </span>

            <div className="min-w-0">
                <div className="font-semibold text-text-1">{title}</div>
                <div className="mt-0.5 text-xs leading-relaxed break-words text-text-3">{[date ? formatTime(date) : null, ...details].filter(Boolean).join(' · ')}</div>
            </div>

            <div className={`numeric text-right text-[15px] font-semibold whitespace-nowrap sm:order-last ${effect === null ? 'text-text-3' : effect > 0 ? 'text-up' : 'text-text-1'}`}>
                {effect === null ? formatCents(amountCents) : formatSignedCents(effect)}
            </div>

            <div className="col-start-2 col-end-4 flex flex-wrap items-center gap-2 sm:col-auto sm:justify-end">
                {cancelableId && (
                    <button type="button" className="btn btn-ghost btn-sm border border-ink-700" disabled={canceling} onClick={() => onCancel(cancelableId)}>
                        {t('cancel')}
                    </button>
                )}
                <StatusPill {...status} />
            </div>
        </li>
    );
}

/** Transactions by day, newest first, with what each one did to the balance. */
export function TransactionList({ transactions, filtered }: { transactions: Transaction[]; filtered: boolean }) {
    const push = useToasts((state) => state.push);
    const refreshWallet = useWallet((state) => state.refresh);
    const [cancelingId, setCancelingId] = useState<string | null>(null);

    const cancel = async (withdrawalId: string) => {
        setCancelingId(withdrawalId);

        try {
            await api(`/withdrawals/${withdrawalId}`, { method: 'DELETE' });
            push({ tone: 'neutral', title: t('withdrawalCanceled'), detail: t('backToBalance') });
            await refreshWallet();
            router.reload({ only: ['transactions', 'wallet', 'realAccount', 'activeWallet'] });
        } catch (exception) {
            push({ tone: 'down', title: exception instanceof ApiError ? exception.message : t('cancelFailed') });
        } finally {
            setCancelingId(null);
        }
    };

    if (transactions.length === 0) {
        return (
            <EmptyState icon={<ReceiptText size={18} aria-hidden="true" />} title={filtered ? t('emptyFilter') : t('empty')}>
                {!filtered && t('emptyText')}
            </EmptyState>
        );
    }

    return (
        <DayList items={transactions} dateOf={transactionDate} keyOf={transactionKey}>
            {(transaction) => (
                <TransactionRow transaction={transaction} canceling={transaction.kind === 'withdrawal' && cancelingId === transaction.withdrawal.id} onCancel={(withdrawalId) => void cancel(withdrawalId)} />
            )}
        </DayList>
    );
}
