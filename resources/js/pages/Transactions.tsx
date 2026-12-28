import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { HistoryFilters, Page, PageHeader, Pagination, PeriodFilter, SelectField } from '@/components/ui';
import { TransactionList } from '@/components/wallet/TransactionList';
import AppLayout from '@/layouts/AppLayout';
import { periodQuery, type Period } from '@/lib/period';
import type { Transaction } from '@/lib/transactions';
import type { Environment } from '@/lib/types';
import { defineMessages, translator } from '@/lib/i18n';

type PaginatedTransactions = { data: Transaction[]; prev_page_url: string | null; next_page_url: string | null; current_page: number; last_page: number; total: number };
type Filter = 'depositos' | 'saques' | 'promocoes';

type Props = {
    account: Environment;
    filter: Filter | null;
    /** The currency chosen; null means all of them. */
    currency: string | null;
    currencies: string[];
    period: Period;
    transactions: PaginatedTransactions;
};

const MESSAGES = defineMessages({
    title: ['Histórico de transações', 'Transaction history', 'Historial de transacciones'],
    description: ['O dinheiro que entrou e saiu do seu saldo, do mais recente ao mais antigo.', 'The money that came into and went out of your balance, newest first.', 'El dinero que entró y salió de tu saldo, del más reciente al más antiguo.'],
    descriptionDemo: ['Créditos e reinícios do seu saldo virtual, do mais recente ao mais antigo.', 'Credits and resets of your virtual balance, newest first.', 'Créditos y reinicios de tu saldo virtual, del más reciente al más antiguo.'],
    transactions: ['Transações', 'Transactions', 'Transacciones'],
    type: ['Tipo de transação', 'Transaction type', 'Tipo de transacción'],
    allTypes: ['Todos os tipos', 'All types', 'Todos los tipos'],
    deposits: ['Depósito', 'Deposit', 'Depósito'],
    withdrawals: ['Saque', 'Withdrawal', 'Retiro'],
    promotions: ['Bônus e torneios', 'Bonuses and tournaments', 'Bonos y torneos'],
    currency: ['Moeda', 'Currency', 'Moneda'],
    allCurrencies: ['Todas as moedas', 'All currencies', 'Todas las monedas'],
    period: ['Período', 'Period', 'Período'],
    tradesElsewhere: ['Ganhos e perdas das operações ficam em outra página.', 'Trade gains and losses are on another page.', 'Las ganancias y pérdidas de las operaciones están en otra página.'],
    tradeHistory: ['Ver histórico de operações', 'View trade history', 'Ver historial de operaciones'],
});
const t = translator(MESSAGES);

const filterOptions = (): { value: Filter | 'todos'; label: string }[] => [
    { value: 'todos', label: t('allTypes') },
    { value: 'depositos', label: t('deposits') },
    { value: 'saques', label: t('withdrawals') },
    { value: 'promocoes', label: t('promotions') },
];

/**
 * The money that came into and went out of a balance: deposits, withdrawals,
 * bonuses and adjustments. Trades have their own page.
 */
export default function Transactions({ account, filter, currency, currencies, period, transactions }: Props) {
    const isFiltered = filter !== null || currency !== null || period.from !== null || period.to !== null;

    const visit = (changes: Partial<Pick<Props, 'filter' | 'currency' | 'period'>>) => {
        const next = { filter, currency, period, ...changes };

        router.get(
            '/transacoes',
            { ...(next.filter ? { tipo: next.filter } : {}), ...(next.currency ? { moeda: next.currency } : {}), ...periodQuery(next.period) },
            { preserveState: true, preserveScroll: true },
        );
    };

    return (
        <AppLayout>
            <Head title={t('title')} />
            <Page width="max-w-5xl">
                <PageHeader title={t('title')} description={account === 'real' ? t('description') : t('descriptionDemo')} />

                <HistoryFilters>
                    <SelectField id="transaction-type" label={t('type')} value={filter ?? 'todos'} options={filterOptions()} onChange={(value) => visit({ filter: value === 'todos' ? null : value })} />
                    <SelectField
                        id="transaction-currency"
                        label={t('currency')}
                        value={currency ?? 'todas'}
                        options={[{ value: 'todas', label: t('allCurrencies') }, ...currencies.map((code) => ({ value: code, label: code }))]}
                        onChange={(value) => visit({ currency: value === 'todas' ? null : value })}
                    />
                    <PeriodFilter label={t('period')} period={period} onChange={(days) => visit({ period: days })} />
                </HistoryFilters>

                <section className="panel" aria-label={t('transactions')}>
                    <div className="flex flex-wrap items-center gap-3 border-b border-ink-800/80 px-4 py-3 sm:min-h-14 sm:px-5">
                        <h2 className="mr-auto flex items-center gap-2 font-bold tracking-tight">
                            {t('transactions')}
                            {transactions.total > 0 && <span className="numeric rounded-full bg-ink-800 px-2 py-0.5 text-[11px] font-semibold text-text-2">{transactions.total}</span>}
                        </h2>
                    </div>

                    <TransactionList transactions={transactions.data} filtered={isFiltered} />
                    <Pagination current={transactions.current_page} last={transactions.last_page} previousUrl={transactions.prev_page_url} nextUrl={transactions.next_page_url} />

                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-xs text-text-3 sm:px-5">
                        {t('tradesElsewhere')}
                        <Link href="/operacoes" className="inline-flex items-center gap-1 font-semibold text-text-2 hover:text-accent">
                            {t('tradeHistory')}
                            <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                    </p>
                </section>
            </Page>
        </AppLayout>
    );
}
