import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronUp, CircleSlash, Clock3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AssetIcon, EmptyState, LivePrice } from '@/components/ui';
import { formatCents, formatCountdown, formatDateTime, formatPrice, formatSignedCents, potentialProfitCents, RESULT_LABELS } from '@/lib/format';
import type { Position } from '@/lib/types';
import { useMarket } from '@/stores/market';
import { defineMessages, translator } from '@/lib/i18n';

const MESSAGES = defineMessages({
    open: ['Aberta', 'Open', 'Abierta'],
    tied: ['Empatada', 'Tied', 'Empatada'],
    elapsed: ['Tempo decorrido', 'Time elapsed', 'Tiempo transcurrido'],
    settling: ['Liquidando…', 'Settling…', 'Liquidando…'],
    trades: ['Operações', 'Trades', 'Operaciones'],
    openTab: ['Abertas', 'Open', 'Abiertas'],
    history: ['Histórico', 'History', 'Historial'],
    show: ['Exibir operações', 'Show trades', 'Mostrar operaciones'],
    hide: ['Ocultar', 'Hide', 'Ocultar'],
    noneOpen: ['Nenhuma operação aberta', 'No open trades', 'Ninguna operación abierta'],
    noneOpenHint: ['Escolha um ativo e use CALL ou PUT para operar.', 'Pick an asset and use CALL or PUT to trade.', 'Elige un activo y usa CALL o PUT para operar.'],
    asset: ['Ativo', 'Asset', 'Activo'],
    direction: ['Direção', 'Direction', 'Dirección'],
    amount: ['Valor', 'Amount', 'Monto'],
    entry: ['Entrada', 'Entry', 'Entrada'],
    current: ['Atual', 'Current', 'Actual'],
    closeNow: ['Se fechar agora', 'If closed now', 'Si cierra ahora'],
    expiry: ['Vencimento', 'Expiry', 'Vencimiento'],
    noneClosed: ['Nada encerrado ainda', 'Nothing closed yet', 'Nada cerrado aún'],
    noneClosedHint: ['As operações encerradas ficam aqui, com os preços usados.', 'Closed trades show up here, with the prices used.', 'Las operaciones cerradas aparecen aquí, con los precios usados.'],
    close: ['Encerramento', 'Close', 'Cierre'],
    status: ['Situação', 'Status', 'Estado'],
    result: ['Resultado', 'Result', 'Resultado'],
    closedAt: ['Encerrada em', 'Closed at', 'Cerrada el'],
});
const t = translator(MESSAGES);

function Direction({ direction }: { direction: Position['direction'] }) {
    return direction === 'call' ? (
        <span className="inline-flex items-center gap-0.5 font-bold text-up">
            <ArrowUpRight size={14} aria-hidden="true" />
            CALL
        </span>
    ) : (
        <span className="inline-flex items-center gap-0.5 font-bold text-down">
            <ArrowDownRight size={14} aria-hidden="true" />
            PUT
        </span>
    );
}

export function ResultBadge({ position }: { position: Position }) {
    const tone = position.result === 'won' ? 'bg-up-soft text-up' : position.result === 'lost' ? 'bg-down-soft text-down' : 'bg-ink-800 text-text-2';

    return <span className={`inline-flex h-5 items-center rounded-md px-1.5 text-[10px] font-bold tracking-wide uppercase ${tone}`}>{RESULT_LABELS[position.result ?? ''] ?? t('open')}</span>;
}

function OpenRow({ position, now }: { position: Position; now: number }) {
    const tick = useMarket((state) => state.ticks[position.asset_id]);
    const expiresAt = new Date(position.expires_at).getTime();
    const openedAt = new Date(position.opened_at).getTime();
    const remaining = expiresAt - now;
    const progress = Math.min(100, Math.max(0, ((now - openedAt) / (expiresAt - openedAt)) * 100));
    const current = tick ? Number(tick.price) : null;
    const entry = Number(position.entry_price);
    const ahead = current === null || current === entry ? null : position.direction === 'call' ? current > entry : current < entry;

    return (
        <tr>
            <td className="font-semibold">
                <span className="flex items-center gap-2">
                    <AssetIcon symbol={position.symbol} size={20} />
                    {position.symbol}
                </span>
            </td>
            <td>
                <Direction direction={position.direction} />
            </td>
            <td data-align="right" className="numeric">
                {formatCents(position.stake_cents)}
            </td>
            <td data-align="right" className="numeric text-text-2">
                {formatPrice(position.entry_price)}
            </td>
            <td data-align="right">{tick ? <LivePrice price={tick.price} className="px-0.5" /> : '—'}</td>
            <td data-align="right" className="numeric">
                {ahead === null ? (
                    <span className="text-text-3">{t('tied')}</span>
                ) : ahead ? (
                    <span className="text-up">+{formatCents(potentialProfitCents(position.stake_cents, position.payout_rate_bps))}</span>
                ) : (
                    <span className="text-down">-{formatCents(position.stake_cents)}</span>
                )}
            </td>
            <td className="w-36">
                {remaining > 0 ? (
                    <div>
                        <div className="numeric text-right text-xs">{formatCountdown(remaining)}</div>
                        <div className="progress-track mt-1" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label={t('elapsed')}>
                            <div className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${position.direction === 'call' ? 'bg-up' : 'bg-down'}`} style={{ width: `${progress}%` }} />
                        </div>
                    </div>
                ) : (
                    <span className="block text-right text-xs font-medium text-demo">{t('settling')}</span>
                )}
            </td>
        </tr>
    );
}

/**
 * Open and settled positions under the chart. On large screens it can be
 * collapsed down to its tab bar, which keeps the count of open positions.
 */
export default function PositionsPanel({ open, closed, collapsed = false, onToggleCollapsed }: { open: Position[]; closed: Position[]; collapsed?: boolean; onToggleCollapsed?: () => void }) {
    const [tab, setTab] = useState<'open' | 'closed'>('open');
    const [now, setNow] = useState(() => Date.now());

    const showTab = (next: 'open' | 'closed') => {
        setTab(next);

        if (collapsed) onToggleCollapsed?.();
    };

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(timer);
    }, []);

    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className={`flex h-10 shrink-0 items-center gap-1 px-3 ${collapsed ? 'lg:border-b-0' : ''} border-b border-ink-800`} role="group" aria-label={t('trades')}>
                <button type="button" className="chip" aria-pressed={tab === 'open'} onClick={() => showTab('open')}>
                    {t('openTab')}
                    <span className={`numeric rounded px-1 text-[10px] ${open.length > 0 ? 'bg-accent text-on-accent' : 'bg-ink-800 text-text-3'}`}>{open.length}</span>
                </button>
                <button type="button" className="chip" aria-pressed={tab === 'closed'} onClick={() => showTab('closed')}>
                    {t('history')}
                </button>
                {onToggleCollapsed && (
                    <button
                        type="button"
                        className="ml-auto hidden h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-text-3 transition-colors hover:bg-ink-800 hover:text-text-1 lg:inline-flex"
                        aria-expanded={!collapsed}
                        onClick={onToggleCollapsed}
                    >
                        {collapsed ? t('show') : t('hide')}
                        {collapsed ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                    </button>
                )}
            </div>
            {/* Stays rendered while the bar slides shut, then turns invisible so it leaves the tab order. */}
            <div className={`thin-scroll min-h-0 flex-1 overflow-auto transition-[visibility] ${collapsed ? 'lg:invisible lg:delay-300' : ''}`}>
                {tab === 'open' &&
                    (open.length === 0 ? (
                        <EmptyState icon={<Clock3 size={18} aria-hidden="true" />} title={t('noneOpen')}>
                            {t('noneOpenHint')}
                        </EmptyState>
                    ) : (
                        <table className="data-table min-w-[720px]">
                            <thead>
                                <tr>
                                    <th>{t('asset')}</th>
                                    <th>{t('direction')}</th>
                                    <th data-align="right">{t('amount')}</th>
                                    <th data-align="right">{t('entry')}</th>
                                    <th data-align="right">{t('current')}</th>
                                    <th data-align="right">{t('closeNow')}</th>
                                    <th data-align="right">{t('expiry')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {open.map((position) => (
                                    <OpenRow key={position.id} position={position} now={now} />
                                ))}
                            </tbody>
                        </table>
                    ))}
                {tab === 'closed' &&
                    (closed.length === 0 ? (
                        <EmptyState icon={<CircleSlash size={18} aria-hidden="true" />} title={t('noneClosed')}>
                            {t('noneClosedHint')}
                        </EmptyState>
                    ) : (
                        <table className="data-table min-w-[720px]">
                            <thead>
                                <tr>
                                    <th>{t('asset')}</th>
                                    <th>{t('direction')}</th>
                                    <th data-align="right">{t('entry')}</th>
                                    <th data-align="right">{t('close')}</th>
                                    <th>{t('status')}</th>
                                    <th data-align="right">{t('result')}</th>
                                    <th data-align="right">{t('closedAt')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {closed.map((position) => (
                                    <tr key={position.id} className="animate-fade">
                                        <td className="font-semibold">
                                            <span className="flex items-center gap-2">
                                                <AssetIcon symbol={position.symbol} size={20} />
                                                {position.symbol}
                                            </span>
                                        </td>
                                        <td>
                                            <Direction direction={position.direction} />
                                        </td>
                                        <td data-align="right" className="numeric text-text-2">
                                            {formatPrice(position.entry_price)}
                                        </td>
                                        <td data-align="right" className="numeric text-text-2">
                                            {formatPrice(position.close_price)}
                                        </td>
                                        <td>
                                            <ResultBadge position={position} />
                                        </td>
                                        <td data-align="right" className={`numeric ${(position.result_cents ?? 0) > 0 ? 'text-up' : (position.result_cents ?? 0) < 0 ? 'text-down' : ''}`}>
                                            {formatSignedCents(position.result_cents ?? 0)}
                                        </td>
                                        <td data-align="right" className="numeric text-xs text-text-2">
                                            {formatDateTime(position.settled_at)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ))}
            </div>
        </div>
    );
}
