import { Head, Link, router } from '@inertiajs/react';
import { ArrowDownLeft, ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, ChevronLeft, ChevronRight, FlaskConical, Gift, Landmark, Lock, ReceiptText, RotateCcw, SlidersHorizontal, Sparkles, Trophy, Undo2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { EmptyState, Money, Page, PageHeader, PanelHeader, Segmented, Stat } from '@/components/ui';
import { DemoResetDialog, type DemoResetLimits } from '@/components/wallet/DemoResetDialog';
import { PaymentHistory } from '@/components/wallet/PaymentHistory';
import AppLayout from '@/layouts/AppLayout';
import { ENTRY_LABELS, formatCents, formatDateTime, formatSignedCents } from '@/lib/format';
import type { Deposit, Environment, WalletSummary, Withdrawal } from '@/lib/types';
import { openDeposit, openWithdraw } from '@/stores/sidePanel';
import { useWallet } from '@/stores/wallet';
import { defineMessages, translator } from '@/lib/i18n';

type Entry = { id: number; seq: number; type: string; available_delta_cents: number; reserved_delta_cents: number; available_after_cents: number; reserved_after_cents: number; reason: string | null; created_at: string | null };
type PaginatedEntries = { data: Entry[]; prev_page_url: string | null; next_page_url: string | null; current_page: number; last_page: number; total: number };
type Collection<T> = { data: T[] } | T[];
type Filter = 'depositos' | 'saques' | 'operacoes' | 'promocoes' | 'ajustes';

type Props = {
    account: Environment;
    hasReal: boolean;
    filter: Filter | null;
    wallet: WalletSummary;
    /** Limits of the demo balance reset; only on the demo account. */
    demoReset: DemoResetLimits | null;
    totals: { deposited_cents: number; withdrawn_cents: number } | null;
    deposits: Collection<Deposit>;
    withdrawals: Collection<Withdrawal>;
    entries: PaginatedEntries;
};

const MESSAGES = defineMessages({
    all: ['Todas', 'All', 'Todas'],
    deposits: ['Depósitos', 'Deposits', 'Depósitos'],
    withdrawals: ['Saques', 'Withdrawals', 'Retiros'],
    trades: ['Operações', 'Trades', 'Operaciones'],
    promotions: ['Bônus e torneios', 'Bonuses and tournaments', 'Bonos y torneos'],
    adjustments: ['Ajustes', 'Adjustments', 'Ajustes'],
    virtual: ['Saldo virtual', 'Virtual balance', 'Saldo virtual'],
    movements: ['Movimentações do saldo', 'Balance movements', 'Movimientos del saldo'],
    total: ['{count} no total', '{count} in total', '{count} en total'],
    emptyType: ['Nenhuma movimentação deste tipo', 'No movements of this type', 'Ningún movimiento de este tipo'],
    empty: ['Sem movimentações ainda', 'No movements yet', 'Sin movimientos aún'],
    movement: ['Movimentação', 'Movement', 'Movimiento'],
    date: ['Data', 'Date', 'Fecha'],
    available: ['Disponível', 'Available', 'Disponible'],
    reserved: ['Reservado', 'Reserved', 'Reservado'],
    after: ['Saldo após', 'Balance after', 'Saldo después'],
    title: ['Histórico de transações', 'Transaction history', 'Historial de transacciones'],
    description: [
        'Tudo o que entrou e saiu do seu saldo, do mais recente ao mais antigo. Cada movimentação fica registrada e não pode ser alterada.',
        'Everything that came in and went out of your balance, newest first. Each movement is recorded and cannot be changed.',
        'Todo lo que entró y salió de tu saldo, del más reciente al más antiguo. Cada movimiento queda registrado y no puede modificarse.',
    ],
    withdraw: ['Sacar', 'Withdraw', 'Retirar'],
    deposit: ['Depositar', 'Deposit', 'Depositar'],
    reset: ['Reiniciar saldo', 'Reset balance', 'Reiniciar saldo'],
    account: ['Conta', 'Account', 'Cuenta'],
    realAccount: ['Conta real', 'Real account', 'Cuenta real'],
    demoAccount: ['Conta demo', 'Demo account', 'Cuenta demo'],
    toTrade: ['Para operar ou sacar', 'To trade or withdraw', 'Para operar o retirar'],
    inProgress: ['Em operações e saques em andamento', 'In ongoing trades and withdrawals', 'En operaciones y retiros en curso'],
    deposited: ['Total depositado', 'Total deposited', 'Total depositado'],
    confirmedDeposits: ['Depósitos confirmados', 'Confirmed deposits', 'Depósitos confirmados'],
    withdrawn: ['Total sacado', 'Total withdrawn', 'Total retirado'],
    completedWithdrawals: ['Saques concluídos', 'Completed withdrawals', 'Retiros completados'],
    noWithdraw: ['Saldo virtual, sem saque', 'Virtual balance, no withdrawals', 'Saldo virtual, sin retiros'],
    inTrades: ['Em operações', 'In trades', 'En operaciones'],
    untilExpiry: ['Reservado até o vencimento', 'Reserved until expiry', 'Reservado hasta el vencimiento'],
    sum: ['Total', 'Total', 'Total'],
    sumHint: ['Disponível + em operações', 'Available + in trades', 'Disponible + en operaciones'],
    filterBy: ['Filtrar por tipo', 'Filter by type', 'Filtrar por tipo'],
    pagination: ["Paginação", "Pagination", "Paginación"],
    previous: ["Anterior", "Previous", "Anterior"],
    next: ["Próxima", "Next", "Siguiente"],
    page: ["Página {current} de {last}", "Page {current} of {last}", "Página {current} de {last}"],
});
const t = translator(MESSAGES);

const REAL_FILTERS: { value: Filter | 'todas'; label: string }[] = [
    {
        value: 'todas',
        get label() {
            return t('all');
        },
    },
    {
        value: 'depositos',
        get label() {
            return t('deposits');
        },
    },
    {
        value: 'saques',
        get label() {
            return t('withdrawals');
        },
    },
    {
        value: 'operacoes',
        get label() {
            return t('trades');
        },
    },
    {
        value: 'promocoes',
        get label() {
            return t('promotions');
        },
    },
    {
        value: 'ajustes',
        get label() {
            return t('adjustments');
        },
    },
];

const DEMO_FILTERS: { value: Filter | 'todas'; label: string }[] = [
    {
        value: 'todas',
        get label() {
            return t('all');
        },
    },
    {
        value: 'operacoes',
        get label() {
            return t('trades');
        },
    },
    {
        value: 'ajustes',
        get label() {
            return t('virtual');
        },
    },
];

const ENTRY_ICONS: Record<string, ReactNode> = {
    demo_grant: <Sparkles size={15} className="text-accent" aria-hidden="true" />,
    demo_reset: <RotateCcw size={15} className="text-info" aria-hidden="true" />,
    position_reserve: <Lock size={15} className="text-text-2" aria-hidden="true" />,
    deposit_credit: <ArrowDownToLine size={15} className="text-up" aria-hidden="true" />,
    deposit_reversal: <Undo2 size={15} className="text-down" aria-hidden="true" />,
    withdrawal_reserve: <Lock size={15} className="text-text-2" aria-hidden="true" />,
    withdrawal_payout: <ArrowUpFromLine size={15} className="text-text-2" aria-hidden="true" />,
    withdrawal_release: <Undo2 size={15} className="text-info" aria-hidden="true" />,
    admin_adjustment: <SlidersHorizontal size={15} className="text-text-2" aria-hidden="true" />,
    bonus_credit: <Gift size={15} className="text-accent" aria-hidden="true" />,
    bonus_forfeit: <Gift size={15} className="text-down" aria-hidden="true" />,
    tournament_fee: <Trophy size={15} className="text-text-2" aria-hidden="true" />,
    tournament_refund: <Trophy size={15} className="text-info" aria-hidden="true" />,
    tournament_prize: <Trophy size={15} className="text-up" aria-hidden="true" />,
};

function entryIcon(entry: Entry): ReactNode {
    return ENTRY_ICONS[entry.type] ?? (entry.available_delta_cents >= 0 ? <ArrowUpRight size={15} className="text-up" aria-hidden="true" /> : <ArrowDownLeft size={15} className="text-down" aria-hidden="true" />);
}

function list<T>(collection: Collection<T>): T[] {
    return Array.isArray(collection) ? collection : collection.data;
}

function Ledger({ entries, filtered }: { entries: PaginatedEntries; filtered: boolean }) {
    return (
        <section className="panel overflow-hidden">
            <PanelHeader title={t('movements')} action={entries.total > 0 && <span className="text-xs text-text-3">{t('total', { count: entries.total.toLocaleString('pt-BR') })}</span>} />
            {entries.data.length === 0 ? (
                <EmptyState icon={<ReceiptText size={18} aria-hidden="true" />} title={filtered ? t('emptyType') : t('empty')} />
            ) : (
                <div className="thin-scroll overflow-x-auto">
                    <table className="data-table min-w-[680px]">
                        <thead>
                            <tr>
                                <th>{t('movement')}</th>
                                <th>{t('date')}</th>
                                <th data-align="right">{t('available')}</th>
                                <th data-align="right">{t('reserved')}</th>
                                <th data-align="right">{t('after')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entries.data.map((entry) => (
                                <tr key={entry.id}>
                                    <td>
                                        <span className="flex items-center gap-2.5 font-medium">
                                            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-ink-800">{entryIcon(entry)}</span>
                                            {ENTRY_LABELS[entry.type] ?? entry.type}
                                        </span>
                                    </td>
                                    <td className="numeric text-xs text-text-2">{formatDateTime(entry.created_at)}</td>
                                    <td data-align="right" className={`numeric ${entry.available_delta_cents > 0 ? 'text-up' : ''}`}>
                                        {entry.available_delta_cents === 0 ? '—' : formatSignedCents(entry.available_delta_cents)}
                                    </td>
                                    <td data-align="right" className="numeric text-text-2">
                                        {entry.reserved_delta_cents === 0 ? '—' : formatSignedCents(entry.reserved_delta_cents)}
                                    </td>
                                    <td data-align="right" className="numeric">
                                        {formatCents(entry.available_after_cents)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {entries.last_page > 1 && (
                <nav className="flex items-center justify-between gap-3 border-t border-ink-800 p-3 text-xs text-text-2" aria-label={t('pagination')}>
                    {entries.prev_page_url ? (
                        <Link href={entries.prev_page_url} className="btn btn-ghost btn-sm" preserveScroll>
                            <ChevronLeft size={15} aria-hidden="true" />
                            {t('previous')}
                        </Link>
                    ) : (
                        <span />
                    )}
                    <span>
                        {t('page', { current: entries.current_page, last: entries.last_page })}
                    </span>
                    {entries.next_page_url ? (
                        <Link href={entries.next_page_url} className="btn btn-ghost btn-sm" preserveScroll>
                            {t('next')}
                            <ChevronRight size={15} aria-hidden="true" />
                        </Link>
                    ) : (
                        <span />
                    )}
                </nav>
            )}
        </section>
    );
}

/**
 * Everything that moved a balance, newest first: the PIX deposits and
 * withdrawals of the real account with their status, and every ledger entry.
 */
export default function Transactions({ account, hasReal, filter, wallet: initialWallet, demoReset, totals, deposits, withdrawals, entries }: Props) {
    const shown = useWallet((state) => state.summary);
    // The live summary only describes this page when it is the same account.
    const wallet = shown?.environment === account ? shown : initialWallet;
    const isReal = account === 'real';
    const filters = isReal ? REAL_FILTERS : DEMO_FILTERS;
    const [resetOpen, setResetOpen] = useState(false);

    const visit = (next: { conta?: Environment; tipo?: Filter | 'todas' }) => {
        const conta = next.conta ?? account;
        const tipo = next.conta && next.conta !== account ? 'todas' : (next.tipo ?? filter ?? 'todas');

        router.get('/transacoes', { conta, ...(tipo === 'todas' ? {} : { tipo }) }, { preserveState: true, preserveScroll: true });
    };

    return (
        <AppLayout>
            <Head title={t('title')} />
            <Page width="max-w-5xl">
                <PageHeader
                    title={t('title')}
                    description={t('description')}
                    actions={
                        isReal ? (
                            <>
                                <button type="button" className="btn btn-ghost btn-sm border border-ink-700" onClick={openWithdraw}>
                                    <ArrowUpFromLine size={15} aria-hidden="true" />
                                    {t('withdraw')}
                                </button>
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => openDeposit()}>
                                    <ArrowDownToLine size={15} aria-hidden="true" />
                                    {t('deposit')}
                                </button>
                            </>
                        ) : (
                            demoReset && (
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => setResetOpen(true)}>
                                    <RotateCcw size={15} aria-hidden="true" />
                                    {t('reset')}
                                </button>
                            )
                        )
                    }
                />

                {demoReset && <DemoResetDialog open={resetOpen} onClose={() => setResetOpen(false)} limits={demoReset} />}

                {hasReal && (
                    <Segmented<Environment>
                        label={t('account')}
                        value={account}
                        onChange={(conta) => visit({ conta })}
                        options={[
                            {
                                value: 'real',
                                label: (
                                    <span className="flex items-center gap-1.5">
                                        <Landmark size={13} aria-hidden="true" />
                                        {t('realAccount')}
                                    </span>
                                ),
                            },
                            {
                                value: 'demo',
                                label: (
                                    <span className="flex items-center gap-1.5">
                                        <FlaskConical size={13} aria-hidden="true" />
                                        {t('demoAccount')}
                                    </span>
                                ),
                            },
                        ]}
                    />
                )}

                {isReal && totals ? (
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <Stat label={t('available')} value={<Money cents={wallet.available_cents} />} hint={t('toTrade')} />
                        <Stat label={t('reserved')} value={<Money cents={wallet.reserved_cents} />} hint={t('inProgress')} />
                        <Stat label={t('deposited')} value={<Money cents={totals.deposited_cents} />} hint={t('confirmedDeposits')} />
                        <Stat label={t('withdrawn')} value={<Money cents={totals.withdrawn_cents} />} hint={t('completedWithdrawals')} />
                    </div>
                ) : (
                    <div className="grid gap-3 sm:grid-cols-3">
                        <Stat label={t('available')} value={<Money cents={wallet.available_cents} />} hint={t('noWithdraw')} />
                        <Stat label={t('inTrades')} value={<Money cents={wallet.reserved_cents} />} hint={t('untilExpiry')} />
                        <Stat label={t('sum')} value={<Money cents={wallet.available_cents + wallet.reserved_cents} />} hint={t('sumHint')} />
                    </div>
                )}

                {isReal && <PaymentHistory deposits={list(deposits)} withdrawals={list(withdrawals)} />}

                <div className="no-scrollbar overflow-x-auto">
                    <Segmented label={t('filterBy')} value={filter ?? 'todas'} options={filters} onChange={(tipo) => visit({ tipo })} />
                </div>

                <Ledger entries={entries} filtered={filter !== null} />
            </Page>
        </AppLayout>
    );
}
