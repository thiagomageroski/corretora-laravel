import { ArrowDown, ArrowUp, History } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AssetIcon } from '@/components/ui';
import { api } from '@/lib/api';
import { formatCents, formatDateTime, formatDayMonth, formatDuration, formatPrice, formatTime, RESULT_LABELS } from '@/lib/format';
import type { Paginated, Position } from '@/lib/types';
import { openAssetOnChart } from '@/stores/sidePanel';
import { FullPageLink, PanelMessage, PanelSelect, PanelShell, PanelSkeleton } from './PanelShell';
import { defineMessages, translator } from '@/lib/i18n';

type Filter = 'all' | 'open' | 'won' | 'lost' | 'neutral' | 'voided';

const MESSAGES = defineMessages({
    all: ['Todas as posições', 'All positions', 'Todas las posiciones'],
    open: ['Em aberto', 'Open', 'Abiertas'],
    won: ['Com lucro', 'In profit', 'Con ganancia'],
    lost: ['Com perda', 'At a loss', 'Con pérdida'],
    neutral: ['Empatadas', 'Tied', 'Empatadas'],
    voided: ['Anuladas', 'Voided', 'Anuladas'],
    running: ['Em andamento', 'In progress', 'En curso'],
    direction: ['Direção', 'Direction', 'Dirección'],
    callAbove: ['CALL (acima)', 'CALL (above)', 'CALL (arriba)'],
    putBelow: ['PUT (abaixo)', 'PUT (below)', 'PUT (abajo)'],
    result: ['Resultado', 'Result', 'Resultado'],
    stillOpen: ['Em aberto', 'Open', 'Abierta'],
    entry: ['Entrada', 'Entry', 'Entrada'],
    close: ['Encerramento', 'Close', 'Cierre'],
    opened: ['Abertura', 'Opened', 'Apertura'],
    expiry: ['Vencimento', 'Expiry', 'Vencimiento'],
    payout: ['Retorno', 'Payout', 'Retorno'],
    received: ['Recebido', 'Received', 'Recibido'],
    tradeNumber: ['Operação #{id}', 'Trade #{id}', 'Operación #{id}'],
    openChart: ['Abrir gráfico', 'Open chart', 'Abrir gráfico'],
    title: ['Histórico de trading', 'Trading history', 'Historial de trading'],
    filter: ['Filtrar operações', 'Filter trades', 'Filtrar operaciones'],
    fullHistory: ['Ver histórico completo e estatísticas', 'See full history and statistics', 'Ver historial completo y estadísticas'],
    loadFailed: ['Não foi possível carregar o histórico.', 'Could not load the history.', 'No se pudo cargar el historial.'],
    checkConnection: ['Verifique sua conexão e tente de novo.', 'Check your connection and try again.', 'Revisa tu conexión e inténtalo de nuevo.'],
    empty: ['Nenhuma operação aqui', 'No trades here', 'Ninguna operación aquí'],
    emptyAll: ['Suas operações desta conta aparecem aqui assim que você abrir a primeira.', 'Your trades on this account show up here as soon as you open the first one.', 'Tus operaciones de esta cuenta aparecen aquí en cuanto abras la primera.'],
    emptyFilter: ['Nenhuma operação com este filtro.', 'No trades with this filter.', 'Ninguna operación con este filtro.'],
});
const t = translator(MESSAGES);

const FILTERS: { value: Filter; label: string }[] = [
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

function query(filter: Filter, page: number): string {
    if (filter === 'all') return `/positions?page=${page}`;
    if (filter === 'open') return `/positions?status=open&page=${page}`;

    return `/positions?status=closed&result=${filter}&page=${page}`;
}

function durationOf(position: Position): number {
    return Math.round((new Date(position.expires_at).getTime() - new Date(position.opened_at).getTime()) / 60_000) * 60;
}

function ResultLine({ position }: { position: Position }) {
    if (position.result === null) {
        return <span className="text-[11px] text-text-3">{t('running')}</span>;
    }

    const cents = position.result_cents ?? 0;
    const percent = position.stake_cents > 0 ? (cents / position.stake_cents) * 100 : 0;
    const tone = cents > 0 ? 'text-up' : cents < 0 ? 'text-down' : 'text-text-3';
    const sign = cents > 0 ? '+' : cents < 0 ? '−' : '';

    return (
        <span className={`numeric text-[11px] ${tone}`}>
            {sign}
            {formatCents(Math.abs(cents))} ({sign}
            {Math.abs(percent).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%)
        </span>
    );
}

function HistoryRow({ position, expanded, onToggle }: { position: Position; expanded: boolean; onToggle: () => void }) {
    const isCall = position.direction === 'call';

    return (
        <li className={`border-b border-ink-800 ${expanded ? 'bg-ink-850' : ''}`}>
            <button type="button" className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-ink-850" aria-expanded={expanded} onClick={onToggle}>
                <span className="w-11 shrink-0 leading-tight">
                    <span className="numeric block text-[13px] font-semibold">{formatTime(position.opened_at)}</span>
                    <span className="block text-[10.5px] text-text-3">{formatDayMonth(position.opened_at)}</span>
                </span>
                <AssetIcon symbol={position.symbol} size={22} />
                <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px] font-semibold">{position.symbol}</span>
                    <span className="block text-[10.5px] text-text-3">{formatDuration(durationOf(position))}</span>
                </span>
                <span className="shrink-0 text-right leading-tight">
                    <span className="flex items-center justify-end gap-1">
                        {isCall ? <ArrowUp size={13} className="text-up" aria-label="CALL" /> : <ArrowDown size={13} className="text-down" aria-label="PUT" />}
                        <span className="numeric text-[13px] font-semibold">{formatCents(position.stake_cents)}</span>
                    </span>
                    <ResultLine position={position} />
                </span>
            </button>
            {expanded && (
                <dl className="grid animate-fade grid-cols-2 gap-x-3 gap-y-1.5 px-3 pb-3 text-[11.5px]">
                    {[
                        [t('direction'), isCall ? t('callAbove') : t('putBelow')],
                        [t('result'), position.result ? RESULT_LABELS[position.result] : t('stillOpen')],
                        [t('entry'), formatPrice(position.entry_price)],
                        [t('close'), position.close_price ? formatPrice(position.close_price) : '—'],
                        [t('opened'), formatDateTime(position.opened_at)],
                        [t('expiry'), formatDateTime(position.expires_at)],
                        [t('payout'), `${(position.payout_rate_bps / 100).toLocaleString('pt-BR')}%`],
                        [t('received'), position.returned_cents === null ? '—' : formatCents(position.returned_cents)],
                    ].map(([label, value]) => (
                        <div key={label} className="min-w-0">
                            <dt className="text-text-3">{label}</dt>
                            <dd className="numeric truncate font-medium text-text-1">{value}</dd>
                        </div>
                    ))}
                    <div className="col-span-2 mt-1 flex items-center justify-between gap-2">
                        <span className="numeric text-[10.5px] text-text-3">{t('tradeNumber', { id: position.id })}</span>
                        <button type="button" className="text-[11.5px] font-semibold text-accent hover:underline" onClick={() => openAssetOnChart(position.asset_id)}>
                            {t('openChart')}
                        </button>
                    </div>
                </dl>
            )}
        </li>
    );
}

/**
 * Every operation of the account in use, newest first, with the result of
 * each one. A row opens to show prices and times as the server recorded them.
 */
export function HistoryPanel() {
    const [filter, setFilter] = useState<Filter>('all');
    const [positions, setPositions] = useState<Position[] | null>(null);
    const [page, setPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [loadingMore, setLoadingMore] = useState(false);
    const [failed, setFailed] = useState(false);
    const [expanded, setExpanded] = useState<number | null>(null);
    const sentinel = useRef<HTMLDivElement>(null);

    const load = useCallback(async (target: Filter, targetPage: number) => {
        const response = await api<Paginated<Position>>(query(target, targetPage));
        setLastPage(response.meta?.last_page ?? 1);
        setPage(targetPage);
        setPositions((current) => (targetPage === 1 || current === null ? response.data : [...current, ...response.data.filter((row) => !current.some((known) => known.id === row.id))]));
    }, []);

    useEffect(() => {
        setPositions(null);
        setFailed(false);
        setExpanded(null);
        load(filter, 1).catch(() => setFailed(true));

        // Fresh results while the container stays open, without losing the rows already scrolled through.
        const timer = window.setInterval(() => {
            api<Paginated<Position>>(query(filter, 1))
                .then((response) =>
                    setPositions((current) => {
                        if (current === null || filter === 'open') return response.data;

                        const fresh = new Map(response.data.map((row) => [row.id, row]));
                        const added = response.data.filter((row) => !current.some((known) => known.id === row.id));

                        return [...added, ...current.map((row) => fresh.get(row.id) ?? row)];
                    }),
                )
                .catch(() => undefined);
        }, 15_000);

        return () => window.clearInterval(timer);
    }, [filter, load]);

    // More rows as the end of the list comes into view.
    useEffect(() => {
        const node = sentinel.current;

        if (!node || page >= lastPage) return;

        const observer = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting && !loadingMore) {
                setLoadingMore(true);
                load(filter, page + 1)
                    .catch(() => undefined)
                    .finally(() => setLoadingMore(false));
            }
        });
        observer.observe(node);

        return () => observer.disconnect();
    }, [filter, page, lastPage, loadingMore, load]);

    return (
        <PanelShell
            title={t('title')}
            toolbar={<PanelSelect label={t('filter')} value={filter} options={FILTERS} onChange={setFilter} />}
            footer={<FullPageLink href="/operacoes">{t('fullHistory')}</FullPageLink>}
        >
            {failed ? (
                <PanelMessage title={t('loadFailed')}>{t('checkConnection')}</PanelMessage>
            ) : positions === null ? (
                <PanelSkeleton rows={8} />
            ) : positions.length === 0 ? (
                <PanelMessage icon={<History size={20} aria-hidden="true" />} title={t('empty')}>
                    {filter === 'all' ? t('emptyAll') : t('emptyFilter')}
                </PanelMessage>
            ) : (
                <>
                    <ul>
                        {positions.map((position) => (
                            <HistoryRow key={position.id} position={position} expanded={expanded === position.id} onToggle={() => setExpanded((current) => (current === position.id ? null : position.id))} />
                        ))}
                    </ul>
                    <div ref={sentinel} className="h-8" aria-hidden="true" />
                    {loadingMore && <PanelSkeleton rows={2} />}
                </>
            )}
        </PanelShell>
    );
}
