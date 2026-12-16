import { Head, Link, router } from '@inertiajs/react';
import { ChartCandlestick, ChevronLeft, ChevronRight, History as HistoryIcon } from 'lucide-react';
import { ResultBadge } from '@/components/terminal/PositionsPanel';
import { AssetIcon, EmptyState, Page, PageHeader, Segmented, Stat } from '@/components/ui';
import AppLayout from '@/layouts/AppLayout';
import { formatCents, formatDateTime, formatPrice, formatSignedCents, providerName } from '@/lib/format';
import type { Paginated, Performance, Position } from '@/lib/types';
import { defineMessages, translator } from '@/lib/i18n';

const MESSAGES = defineMessages({
    all: ['Todas', 'All', 'Todas'],
    open: ['Abertas', 'Open', 'Abiertas'],
    won: ['Positivas', 'Positive', 'Positivas'],
    lost: ['Negativas', 'Negative', 'Negativas'],
    neutral: ['Neutras', 'Neutral', 'Neutras'],
    voided: ['Anuladas', 'Voided', 'Anuladas'],
    trades: ['Operações', 'Trades', 'Operaciones'],
    title: ['Histórico de operações', 'Trade history', 'Historial de operaciones'],
    description: [
        'Preços e horários usados em cada operação da conta selecionada. Depois de encerrada, uma operação não pode ser alterada.',
        'Prices and times used in each trade on the selected account. Once closed, a trade cannot be changed.',
        'Precios y horarios usados en cada operación de la cuenta seleccionada. Una vez cerrada, una operación no puede modificarse.',
    ],
    openCount: ['{count} abertas', '{count} open', '{count} abiertas'],
    result: ['Resultado', 'Result', 'Resultado'],
    onClosed: ['Nas operações encerradas', 'On closed trades', 'En operaciones cerradas'],
    wonLost: ['Positivas / negativas', 'Positive / negative', 'Positivas / negativas'],
    neutralCount: ['{count} neutras ou anuladas', '{count} neutral or voided', '{count} neutras o anuladas'],
    hitRate: ['Taxa de acerto', 'Hit rate', 'Tasa de acierto'],
    decided: ['Em {count} decididas', 'Over {count} decided', 'En {count} decididas'],
    noneDecided: ['Sem operações decididas', 'No decided trades', 'Sin operaciones decididas'],
    filterBy: ['Filtrar por situação', 'Filter by status', 'Filtrar por estado'],
    emptyFilter: ['Nenhuma operação com este filtro', 'No trades with this filter', 'Ninguna operación con este filtro'],
    empty: ['Nenhuma operação ainda', 'No trades yet', 'Ninguna operación aún'],
    goTrade: ['Vá em Negociar para começar', 'Go to Trade to get started', 'Ve a Operar para empezar'],
    asset: ['Ativo', 'Asset', 'Activo'],
    direction: ['Direção', 'Direction', 'Dirección'],
    amount: ['Valor', 'Amount', 'Monto'],
    entry: ['Entrada', 'Entry', 'Entrada'],
    close: ['Encerramento', 'Close', 'Cierre'],
    source: ['Fonte', 'Source', 'Fuente'],
    opened: ['Abertura', 'Opened', 'Apertura'],
    expiry: ['Vencimento', 'Expiry', 'Vencimiento'],
    status: ['Situação', 'Status', 'Estado'],
    refunded: ['Sem preço de referência no vencimento; valor devolvido.', 'No reference price at expiry; amount refunded.', 'Sin precio de referencia al vencimiento; monto devuelto.'],
    pagination: ["Paginação", "Pagination", "Paginación"],
    previous: ["Anterior", "Previous", "Anterior"],
    next: ["Próxima", "Next", "Siguiente"],
    page: ["Página {current} de {last}", "Page {current} of {last}", "Página {current} de {last}"],
});
const t = translator(MESSAGES);

const FILTERS = [
    {
        value: 'all',
        get label() {
            return t('all');
        },
    },
    {
        value: 'open',
        get label() {
            return t('open');
        },
    },
    {
        value: 'won',
        get label() {
            return t('won');
        },
    },
    {
        value: 'lost',
        get label() {
            return t('lost');
        },
    },
    {
        value: 'neutral',
        get label() {
            return t('neutral');
        },
    },
    {
        value: 'voided',
        get label() {
            return t('voided');
        },
    },
];

export default function History({ positions, performance, filter }: { positions: Paginated<Position>; performance: Performance; filter: string | null }) {
    const decided = performance.won + performance.lost;
    const net = performance.net_result_cents;

    const applyFilter = (value: string) => {
        router.get('/operacoes', value === 'all' ? {} : { result: value }, { preserveState: true, preserveScroll: true });
    };

    return (
        <AppLayout>
            <Head title={t('trades')} />
            <Page>
                <PageHeader title={t('title')} description={t('description')} />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <Stat label={t('trades')} value={performance.total} hint={t('openCount', { count: performance.open })} />
                    <Stat label={t('result')} value={<span className={net > 0 ? 'text-up' : net < 0 ? 'text-down' : ''}>{formatSignedCents(net)}</span>} hint={t('onClosed')} />
                    <Stat label={t('wonLost')} value={`${performance.won} / ${performance.lost}`} hint={t('neutralCount', { count: performance.neutral + performance.voided })} />
                    <Stat
                        label={t('hitRate')}
                        value={decided > 0 ? `${((performance.won / decided) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—'}
                        hint={decided > 0 ? t('decided', { count: decided }) : t('noneDecided')}
                    />
                </div>

                <div className="no-scrollbar overflow-x-auto">
                    <Segmented label={t('filterBy')} value={filter ?? 'all'} options={FILTERS} onChange={applyFilter} />
                </div>

                <div className="panel thin-scroll overflow-x-auto">
                    {positions.data.length === 0 ? (
                        <EmptyState icon={<HistoryIcon size={18} aria-hidden="true" />} title={filter ? t('emptyFilter') : t('empty')}>
                            {!filter && (
                                <Link href="/negociar" className="inline-flex items-center gap-1 underline">
                                    <ChartCandlestick size={13} aria-hidden="true" />
                                    {t('goTrade')}
                                </Link>
                            )}
                        </EmptyState>
                    ) : (
                        <table className="data-table min-w-[1020px]">
                            <thead>
                                <tr>
                                    <th>{t('asset')}</th>
                                    <th>{t('direction')}</th>
                                    <th data-align="right">{t('amount')}</th>
                                    <th data-align="right">{t('entry')}</th>
                                    <th data-align="right">{t('close')}</th>
                                    <th>{t('source')}</th>
                                    <th data-align="right">{t('opened')}</th>
                                    <th data-align="right">{t('expiry')}</th>
                                    <th>{t('status')}</th>
                                    <th data-align="right">{t('result')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {positions.data.map((position) => (
                                    <tr key={position.id}>
                                        <td className="font-semibold">
                                            <span className="flex items-center gap-2">
                                                <AssetIcon symbol={position.symbol} size={20} />
                                                {position.symbol}
                                            </span>
                                        </td>
                                        <td className={position.direction === 'call' ? 'font-semibold text-up' : 'font-semibold text-down'}>{position.direction === 'call' ? 'CALL' : 'PUT'}</td>
                                        <td data-align="right" className="numeric">
                                            {formatCents(position.stake_cents)}
                                        </td>
                                        <td data-align="right" className="numeric text-text-2">
                                            {formatPrice(position.entry_price)}
                                        </td>
                                        <td data-align="right" className="numeric text-text-2">
                                            {formatPrice(position.close_price)}
                                        </td>
                                        <td className="text-xs text-text-2">{providerName(position.entry_source)}</td>
                                        <td data-align="right" className="numeric text-xs text-text-2">
                                            {formatDateTime(position.opened_at)}
                                        </td>
                                        <td data-align="right" className="numeric text-xs text-text-2">
                                            {formatDateTime(position.expires_at)}
                                        </td>
                                        <td title={position.void_reason === 'no_reference_price' ? t('refunded') : undefined}>
                                            <ResultBadge position={position} />
                                        </td>
                                        <td data-align="right" className={`numeric ${(position.result_cents ?? 0) > 0 ? 'text-up' : (position.result_cents ?? 0) < 0 ? 'text-down' : ''}`}>
                                            {position.result_cents === null ? '—' : formatSignedCents(position.result_cents)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {positions.meta && positions.meta.last_page > 1 && (
                    <nav className="flex items-center justify-between gap-3 text-xs text-text-2" aria-label={t('pagination')}>
                        {positions.links?.prev ? (
                            <Link href={positions.links.prev} className="btn btn-ghost btn-sm">
                                <ChevronLeft size={15} aria-hidden="true" />
                                {t('previous')}
                            </Link>
                        ) : (
                            <span />
                        )}
                        <span>
                            {t('page', { current: positions.meta.current_page, last: positions.meta.last_page })}
                        </span>
                        {positions.links?.next ? (
                            <Link href={positions.links.next} className="btn btn-ghost btn-sm">
                                {t('next')}
                                <ChevronRight size={15} aria-hidden="true" />
                            </Link>
                        ) : (
                            <span />
                        )}
                    </nav>
                )}
            </Page>
        </AppLayout>
    );
}
