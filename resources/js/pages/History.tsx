import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, ChartCandlestick, History as HistoryIcon } from 'lucide-react';
import { TradeList } from '@/components/terminal/TradeList';
import { EmptyState, HistoryFilters, Page, PageHeader, Pagination, PeriodFilter, Segmented, SelectField } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { CATEGORY_LABELS } from '@/lib/format';
import { periodQuery, type Period } from '@/lib/period';
import type { Environment, Paginated, Position } from '@/lib/types';
import { defineMessages, translator } from '@/lib/i18n';

type Filter = 'open' | 'won' | 'lost' | 'neutral' | 'voided';

type Props = {
    account: Environment;
    /** The kind of asset listed, by its category code; null lists them all. */
    instrument: string | null;
    /** The kinds of asset that can be traded. */
    instruments: string[];
    positions: Paginated<Position>;
    filter: Filter | null;
    period: Period;
};

const MESSAGES = defineMessages({
    title: ['Histórico de operações', 'Trade history', 'Historial de operaciones'],
    description: [
        'Preços e horários usados em cada operação. Depois de encerrada, uma operação não pode ser alterada.',
        'Prices and times used in each trade. Once closed, a trade cannot be changed.',
        'Precios y horarios usados en cada operación. Una vez cerrada, una operación no puede modificarse.',
    ],
    all: ['Todas', 'All', 'Todas'],
    open: ['Abertas', 'Open', 'Abiertas'],
    won: ['Positivas', 'Positive', 'Positivas'],
    lost: ['Negativas', 'Negative', 'Negativas'],
    neutral: ['Neutras', 'Neutral', 'Neutras'],
    voided: ['Anuladas', 'Voided', 'Anuladas'],
    trades: ['Operações', 'Trades', 'Operaciones'],
    instrument: ['Instrumento de negociação', 'Trading instrument', 'Instrumento de negociación'],
    allInstruments: ['Todos os instrumentos', 'All instruments', 'Todos los instrumentos'],
    accountType: ['Tipo de conta', 'Account type', 'Tipo de cuenta'],
    real: ['Real', 'Real', 'Real'],
    demo: ['Demo', 'Demo', 'Demo'],
    period: ['Período', 'Period', 'Período'],
    filterBy: ['Filtrar por situação', 'Filter by status', 'Filtrar por estado'],
    emptyFilter: ['Nenhuma operação com esses filtros', 'No trades with these filters', 'Ninguna operación con estos filtros'],
    empty: ['Nenhuma operação ainda', 'No trades yet', 'Ninguna operación aún'],
    goTrade: ['Vá em Negociar para começar', 'Go to Trade to get started', 'Ve a Operar para empezar'],
    paymentsElsewhere: ['Depósitos e saques ficam em outra página.', 'Deposits and withdrawals are on another page.', 'Los depósitos y retiros están en otra página.'],
    transactionHistory: ['Ver histórico de transações', 'View transaction history', 'Ver historial de transacciones'],
});
const t = translator(MESSAGES);

const filterOptions = (): { value: Filter | 'all'; label: string }[] => (['all', 'open', 'won', 'lost', 'neutral', 'voided'] as const).map((value) => ({ value, label: t(value) }));

/** Every trade of an account. It starts on the one in use and can show the other without switching to it. */
export default function History({ account, instrument, instruments, positions, filter, period }: Props) {
    const isFiltered = instrument !== null || filter !== null || period.from !== null || period.to !== null;

    const visit = (changes: Partial<Pick<Props, 'account' | 'instrument' | 'filter' | 'period'>>) => {
        const next = { account, instrument, filter, period, ...changes };

        router.get(
            '/operacoes',
            { conta: next.account, ...(next.instrument ? { instrumento: next.instrument } : {}), ...(next.filter ? { result: next.filter } : {}), ...periodQuery(next.period) },
            { preserveState: true, preserveScroll: true },
        );
    };

    return (
        <AppLayout>
            <Head title={t('title')} />
            <Page width="max-w-5xl">
                <PageHeader title={t('title')} description={t('description')} />

                <HistoryFilters>
                    <SelectField
                        id="trade-instrument"
                        label={t('instrument')}
                        value={instrument ?? 'all'}
                        options={[{ value: 'all', label: t('allInstruments') }, ...instruments.map((code) => ({ value: code, label: code === 'forex' ? 'Forex' : (CATEGORY_LABELS[code] ?? code) }))]}
                        onChange={(value) => visit({ instrument: value === 'all' ? null : value })}
                    />
                    <SelectField<Environment>
                        id="trade-account"
                        label={t('accountType')}
                        value={account}
                        options={[
                            { value: 'real', label: t('real') },
                            { value: 'demo', label: t('demo') },
                        ]}
                        onChange={(value) => visit({ account: value })}
                    />
                    <PeriodFilter label={t('period')} period={period} onChange={(days) => visit({ period: days })} />
                </HistoryFilters>

                <section className="panel" aria-label={t('trades')}>
                    <div className="flex flex-wrap items-center gap-3 border-b border-ink-800/80 px-4 py-3 sm:min-h-14 sm:px-5">
                        <h2 className="mr-auto flex items-center gap-2 font-bold tracking-tight">
                            {t('trades')}
                            {(positions.meta?.total ?? 0) > 0 && <span className="numeric rounded-full bg-ink-800 px-2 py-0.5 text-[11px] font-semibold text-text-2">{positions.meta?.total}</span>}
                        </h2>
                        <div className="no-scrollbar order-last w-full overflow-x-auto lg:order-none lg:w-auto">
                            <Segmented label={t('filterBy')} value={filter ?? 'all'} options={filterOptions()} onChange={(value) => visit({ filter: value === 'all' ? null : value })} />
                        </div>
                    </div>

                    {positions.data.length === 0 ? (
                        <div className="border-b border-ink-800/80">
                            <EmptyState icon={<HistoryIcon size={18} aria-hidden="true" />} title={isFiltered ? t('emptyFilter') : t('empty')}>
                                {!isFiltered && (
                                    <Link href="/negociar" className="inline-flex items-center gap-1 underline">
                                        <ChartCandlestick size={13} aria-hidden="true" />
                                        {t('goTrade')}
                                    </Link>
                                )}
                            </EmptyState>
                        </div>
                    ) : (
                        <TradeList positions={positions.data} />
                    )}
                    {positions.meta && <Pagination current={positions.meta.current_page} last={positions.meta.last_page} previousUrl={positions.links?.prev ?? null} nextUrl={positions.links?.next ?? null} />}

                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-xs text-text-3 sm:px-5">
                        {t('paymentsElsewhere')}
                        <Link href="/transacoes" className="inline-flex items-center gap-1 font-semibold text-text-2 hover:text-accent">
                            {t('transactionHistory')}
                            <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                    </p>
                </section>
            </Page>
        </AppLayout>
    );
}
