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

const REAL_FILTERS: { value: Filter | 'todas'; label: string }[] = [
    { value: 'todas', label: 'Todas' },
    { value: 'depositos', label: 'Depósitos' },
    { value: 'saques', label: 'Saques' },
    { value: 'operacoes', label: 'Operações' },
    { value: 'promocoes', label: 'Bônus e torneios' },
    { value: 'ajustes', label: 'Ajustes' },
];

const DEMO_FILTERS: { value: Filter | 'todas'; label: string }[] = [
    { value: 'todas', label: 'Todas' },
    { value: 'operacoes', label: 'Operações' },
    { value: 'ajustes', label: 'Saldo virtual' },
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
            <PanelHeader title="Movimentações do saldo" action={entries.total > 0 && <span className="text-xs text-text-3">{entries.total.toLocaleString('pt-BR')} no total</span>} />
            {entries.data.length === 0 ? (
                <EmptyState icon={<ReceiptText size={18} aria-hidden="true" />} title={filtered ? 'Nenhuma movimentação deste tipo' : 'Sem movimentações ainda'} />
            ) : (
                <div className="thin-scroll overflow-x-auto">
                    <table className="data-table min-w-[680px]">
                        <thead>
                            <tr>
                                <th>Movimentação</th>
                                <th>Data</th>
                                <th data-align="right">Disponível</th>
                                <th data-align="right">Reservado</th>
                                <th data-align="right">Saldo após</th>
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
                <nav className="flex items-center justify-between gap-3 border-t border-ink-800 p-3 text-xs text-text-2" aria-label="Paginação">
                    {entries.prev_page_url ? (
                        <Link href={entries.prev_page_url} className="btn btn-ghost btn-sm" preserveScroll>
                            <ChevronLeft size={15} aria-hidden="true" />
                            Anterior
                        </Link>
                    ) : (
                        <span />
                    )}
                    <span>
                        Página {entries.current_page} de {entries.last_page}
                    </span>
                    {entries.next_page_url ? (
                        <Link href={entries.next_page_url} className="btn btn-ghost btn-sm" preserveScroll>
                            Próxima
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
            <Head title="Histórico de transações" />
            <Page width="max-w-5xl">
                <PageHeader
                    title="Histórico de transações"
                    description="Tudo o que entrou e saiu do seu saldo, do mais recente ao mais antigo. Cada movimentação fica registrada e não pode ser alterada."
                    actions={
                        isReal ? (
                            <>
                                <button type="button" className="btn btn-ghost btn-sm border border-ink-700" onClick={openWithdraw}>
                                    <ArrowUpFromLine size={15} aria-hidden="true" />
                                    Sacar
                                </button>
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => openDeposit()}>
                                    <ArrowDownToLine size={15} aria-hidden="true" />
                                    Depositar
                                </button>
                            </>
                        ) : (
                            demoReset && (
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => setResetOpen(true)}>
                                    <RotateCcw size={15} aria-hidden="true" />
                                    Reiniciar saldo
                                </button>
                            )
                        )
                    }
                />

                {demoReset && <DemoResetDialog open={resetOpen} onClose={() => setResetOpen(false)} limits={demoReset} />}

                {hasReal && (
                    <Segmented<Environment>
                        label="Conta"
                        value={account}
                        onChange={(conta) => visit({ conta })}
                        options={[
                            {
                                value: 'real',
                                label: (
                                    <span className="flex items-center gap-1.5">
                                        <Landmark size={13} aria-hidden="true" />
                                        Conta real
                                    </span>
                                ),
                            },
                            {
                                value: 'demo',
                                label: (
                                    <span className="flex items-center gap-1.5">
                                        <FlaskConical size={13} aria-hidden="true" />
                                        Conta demo
                                    </span>
                                ),
                            },
                        ]}
                    />
                )}

                {isReal && totals ? (
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <Stat label="Disponível" value={<Money cents={wallet.available_cents} />} hint="Para operar ou sacar" />
                        <Stat label="Reservado" value={<Money cents={wallet.reserved_cents} />} hint="Em operações e saques em andamento" />
                        <Stat label="Total depositado" value={<Money cents={totals.deposited_cents} />} hint="Depósitos confirmados" />
                        <Stat label="Total sacado" value={<Money cents={totals.withdrawn_cents} />} hint="Saques concluídos" />
                    </div>
                ) : (
                    <div className="grid gap-3 sm:grid-cols-3">
                        <Stat label="Disponível" value={<Money cents={wallet.available_cents} />} hint="Saldo virtual, sem saque" />
                        <Stat label="Em operações" value={<Money cents={wallet.reserved_cents} />} hint="Reservado até o vencimento" />
                        <Stat label="Total" value={<Money cents={wallet.available_cents + wallet.reserved_cents} />} hint="Disponível + em operações" />
                    </div>
                )}

                {isReal && <PaymentHistory deposits={list(deposits)} withdrawals={list(withdrawals)} />}

                <div className="no-scrollbar overflow-x-auto">
                    <Segmented label="Filtrar por tipo" value={filter ?? 'todas'} options={filters} onChange={(tipo) => visit({ tipo })} />
                </div>

                <Ledger entries={entries} filtered={filter !== null} />
            </Page>
        </AppLayout>
    );
}
