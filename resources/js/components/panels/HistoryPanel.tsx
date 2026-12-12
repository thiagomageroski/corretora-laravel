import { ArrowDown, ArrowUp, History } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AssetIcon } from '@/components/ui';
import { api } from '@/lib/api';
import { formatCents, formatDateTime, formatDayMonth, formatDuration, formatPrice, formatTime, RESULT_LABELS } from '@/lib/format';
import type { Paginated, Position } from '@/lib/types';
import { openAssetOnChart } from '@/stores/sidePanel';
import { FullPageLink, PanelMessage, PanelSelect, PanelShell, PanelSkeleton } from './PanelShell';

type Filter = 'all' | 'open' | 'won' | 'lost' | 'neutral' | 'voided';

const FILTERS: { value: Filter; label: string }[] = [
    { value: 'all', label: 'Todas as posições' },
    { value: 'open', label: 'Em aberto' },
    { value: 'won', label: 'Com lucro' },
    { value: 'lost', label: 'Com perda' },
    { value: 'neutral', label: 'Empatadas' },
    { value: 'voided', label: 'Anuladas' },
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
        return <span className="text-[11px] text-text-3">Em andamento</span>;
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
                        ['Direção', isCall ? 'CALL (acima)' : 'PUT (abaixo)'],
                        ['Resultado', position.result ? RESULT_LABELS[position.result] : 'Em aberto'],
                        ['Entrada', formatPrice(position.entry_price)],
                        ['Encerramento', position.close_price ? formatPrice(position.close_price) : '—'],
                        ['Abertura', formatDateTime(position.opened_at)],
                        ['Vencimento', formatDateTime(position.expires_at)],
                        ['Retorno', `${(position.payout_rate_bps / 100).toLocaleString('pt-BR')}%`],
                        ['Recebido', position.returned_cents === null ? '—' : formatCents(position.returned_cents)],
                    ].map(([label, value]) => (
                        <div key={label} className="min-w-0">
                            <dt className="text-text-3">{label}</dt>
                            <dd className="numeric truncate font-medium text-text-1">{value}</dd>
                        </div>
                    ))}
                    <div className="col-span-2 mt-1 flex items-center justify-between gap-2">
                        <span className="numeric text-[10.5px] text-text-3">Operação #{position.id}</span>
                        <button type="button" className="text-[11.5px] font-semibold text-accent hover:underline" onClick={() => openAssetOnChart(position.asset_id)}>
                            Abrir gráfico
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
            title="Histórico de trading"
            toolbar={<PanelSelect label="Filtrar operações" value={filter} options={FILTERS} onChange={setFilter} />}
            footer={<FullPageLink href="/operacoes">Ver histórico completo e estatísticas</FullPageLink>}
        >
            {failed ? (
                <PanelMessage title="Não foi possível carregar o histórico.">Verifique sua conexão e tente de novo.</PanelMessage>
            ) : positions === null ? (
                <PanelSkeleton rows={8} />
            ) : positions.length === 0 ? (
                <PanelMessage icon={<History size={20} aria-hidden="true" />} title="Nenhuma operação aqui">
                    {filter === 'all' ? 'Suas operações desta conta aparecem aqui assim que você abrir a primeira.' : 'Nenhuma operação com este filtro.'}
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
