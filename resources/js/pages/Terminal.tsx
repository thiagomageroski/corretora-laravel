import { Head, usePage } from '@inertiajs/react';
import { ChartCandlestick, Layers, List } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PriceChart from '@/components/chart/PriceChart';
import AssetList from '@/components/terminal/AssetList';
import PositionsPanel from '@/components/terminal/PositionsPanel';
import TradePanel, { TradePanelCompact } from '@/components/terminal/TradePanel';
import { useTradeTicket } from '@/components/terminal/useTradeTicket';
import WelcomeTour, { type TourStep } from '@/components/terminal/WelcomeTour';
import AppLayout from '@/layouts/AppLayout';
import { api } from '@/lib/api';
import { formatPrice, formatSignedCents, RESULT_LABELS } from '@/lib/format';
import { shortcutFor } from '@/lib/shortcuts';
import { playResultTone } from '@/lib/sound';
import type { Asset, Category, Paginated, Position, SharedProps, TradingRules, WalletSummary } from '@/lib/types';
import { getEcho, useMarket } from '@/stores/market';
import { usePreferences } from '@/stores/preferences';
import { useSidePanel } from '@/stores/sidePanel';
import { useToasts } from '@/stores/toasts';
import { useWallet } from '@/stores/wallet';
import { defineMessages, translator } from '@/lib/i18n';

type Props = {
    assets: { data: Asset[] };
    categories: Category[];
    recentAssetIds: number[];
    wallet: WalletSummary;
    openPositions: { data: Position[] };
    closedPositions: { data: Position[] };
    rules: TradingRules;
    /** True only on a new account's first visit, which gets the introduction. */
    showTour: boolean;
};

const MESSAGES = defineMessages({
    closed: ['Encerrada', 'Closed', 'Cerrada'],
    entryClose: ['Entrada {entry} · Encerramento {close}', 'Entry {entry} · Close {close}', 'Entrada {entry} · Cierre {close}'],
    refunded: ['Sem preço de referência no vencimento; valor devolvido.', 'No reference price at expiry; amount refunded.', 'Sin precio de referencia al vencimiento; monto devuelto.'],
    opened: ['{direction} aberto em {symbol}', '{direction} opened on {symbol}', '{direction} abierto en {symbol}'],
    entry: ['Entrada {price}', 'Entry {price}', 'Entrada {price}'],
    trade: ['Negociar', 'Trade', 'Operar'],
    sections: ['Seções do terminal', 'Terminal sections', 'Secciones del terminal'],
    chart: ['Gráfico', 'Chart', 'Gráfico'],
    assets: ['Ativos', 'Assets', 'Activos'],
    positions: ['Posições ({count})', 'Positions ({count})', 'Posiciones ({count})'],
    trades: ['Operações', 'Trades', 'Operaciones'],
    ticket: ['Painel de operação', 'Trade panel', 'Panel de operación'],
});
const t = translator(MESSAGES);

const QUOTE_FRESH_MS = 5000;
type MobileTab = 'chart' | 'assets' | 'positions';

/**
 * True while the provider keeps publishing new quotes for the asset. Only a new
 * source timestamp counts, so polling that returns the same old quote does not.
 * Timing uses this browser's clock alone, so clock differences cannot affect it.
 */
function useQuoteIsFresh(assetId: number | null): boolean {
    const sourceAt = useMarket((state) => (assetId === null ? undefined : state.ticks[assetId]?.source_at));
    const [changedAt, setChangedAt] = useState<number | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const previous = useRef<{
        assetId: number | null;
        sourceAt: string | undefined;
    }>({ assetId, sourceAt: undefined });

    useEffect(() => {
        const last = previous.current;

        if (last.assetId !== assetId) {
            setChangedAt(null);
        } else if (last.sourceAt !== undefined && sourceAt !== undefined && last.sourceAt !== sourceAt) {
            setChangedAt(Date.now());
        }

        previous.current = { assetId, sourceAt };
    }, [assetId, sourceAt]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(timer);
    }, []);

    return changedAt !== null && now - changedAt < QUOTE_FRESH_MS;
}

/**
 * A panel's open or closed state, remembered in this browser. Storage can be
 * unavailable (private mode), in which case it lasts only for the visit.
 */
function useStoredFlag(key: string, fallback: boolean): [boolean, () => void] {
    const [value, setValue] = useState(() => {
        try {
            const stored = localStorage.getItem(key);

            return stored === null ? fallback : stored === '1';
        } catch {
            return fallback;
        }
    });

    const toggle = useCallback(() => {
        setValue((current) => {
            try {
                localStorage.setItem(key, current ? '0' : '1');
            } catch {
                /* Remembered for this visit only. */
            }

            return !current;
        });
    }, [key]);

    return [value, toggle];
}

function TicketArea({ asset, wallet, rules, hasFreshQuote, onOpened, variant }: { asset: Asset; wallet: WalletSummary; rules: TradingRules; hasFreshQuote: boolean; onOpened: (position: Position) => void; variant: 'full' | 'compact' }) {
    const ticket = useTradeTicket({
        asset,
        wallet,
        rules,
        hasFreshQuote,
        onOpened,
    });
    const shortcutsOn = usePreferences((state) => state.preferences.keyboard_shortcuts);
    const ticketRef = useRef(ticket);
    ticketRef.current = ticket;

    // Only the full ticket listens, so a hidden compact copy never trades twice.
    useEffect(() => {
        if (variant !== 'full' || !shortcutsOn) return;

        const onKey = (event: KeyboardEvent) => {
            const shortcut = shortcutFor(event);
            const current = ticketRef.current;

            if (!shortcut) return;

            event.preventDefault();

            if ((shortcut.action === 'call' || shortcut.action === 'put') && !current.disabled) current.open(shortcut.action);
            if (shortcut.action === 'stake-up') current.nudgeAmount(1000);
            if (shortcut.action === 'stake-down') current.nudgeAmount(-1000);
            if (shortcut.action === 'duration' && shortcut.index !== undefined && rules.durations_seconds[shortcut.index]) current.setDuration(rules.durations_seconds[shortcut.index]);
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [variant, shortcutsOn, rules.durations_seconds]);

    return variant === 'full' ? <TradePanel asset={asset} ticket={ticket} rules={rules} /> : <TradePanelCompact asset={asset} ticket={ticket} rules={rules} />;
}

export default function Terminal({ assets: initialAssets, categories, recentAssetIds, wallet: initialWallet, openPositions, closedPositions, rules, showTour }: Props) {
    const { props, url } = usePage<Props & SharedProps>();
    const userId = props.auth.user?.id;
    const push = useToasts((state) => state.push);

    const walletSummary = useWallet((state) => state.summary);
    const refreshWallet = useWallet((state) => state.refresh);
    const setChartAsset = useSidePanel((state) => state.setChartAsset);
    const wallet = walletSummary ?? initialWallet;

    const [assets, setAssets] = useState(initialAssets.data);
    const [open, setOpen] = useState(openPositions.data);
    const [closed, setClosed] = useState(closedPositions.data);
    const [recentIds, setRecentIds] = useState(recentAssetIds);
    const [chosenTab, setMobileTab] = useState<MobileTab>('chart');
    const [tourStep, setTourStep] = useState<TourStep | null>(null);
    // The introduction brings up what it is talking about, without changing what the person left open.
    const mobileTab: MobileTab = tourStep === null ? chosenTab : tourStep === 'list' ? 'assets' : 'chart';
    const [selectedId, setSelectedId] = useState<number | null>(() => {
        const requested = Number(new URLSearchParams(url.split('?')[1] ?? '').get('asset'));

        if (requested && initialAssets.data.some((asset) => asset.id === requested)) {
            return requested;
        }

        return initialAssets.data.find((asset) => asset.tradable && asset.quote)?.id ?? initialAssets.data[0]?.id ?? null;
    });

    const selected = useMemo(() => assets.find((asset) => asset.id === selectedId) ?? null, [assets, selectedId]);
    const refreshing = useRef(false);
    const knownOpenIds = useRef(new Set(openPositions.data.map((position) => position.id)));

    const announceSettlements = useCallback(
        (settled: Position[]) => {
            for (const position of settled) {
                if (!knownOpenIds.current.has(position.id)) continue;

                knownOpenIds.current.delete(position.id);

                const cents = position.result_cents ?? 0;
                const tone = position.result === 'won' ? 'up' : position.result === 'lost' ? 'down' : 'neutral';

                if (usePreferences.getState().preferences.notify_settlement_toast) {
                    push({
                        tone,
                        title: `${position.symbol}: ${RESULT_LABELS[position.result ?? ''] ?? t('closed')} ${formatSignedCents(cents)}`,
                        detail: position.close_price ? t('entryClose', { entry: formatPrice(position.entry_price), close: formatPrice(position.close_price) }) : t('refunded'),
                    });
                }

                if (usePreferences.getState().preferences.sound_on_settlement) {
                    playResultTone(position.result === 'won' ? 'won' : position.result === 'lost' ? 'lost' : 'neutral');
                }
            }
        },
        [push],
    );

    const refresh = useCallback(async () => {
        if (refreshing.current) return;

        refreshing.current = true;

        try {
            const [, openResponse, closedResponse] = await Promise.all([refreshWallet(), api<Paginated<Position>>('/positions?status=open'), api<Paginated<Position>>('/positions?status=closed')]);
            setOpen(openResponse.data);
            setClosed(closedResponse.data);
            announceSettlements(closedResponse.data);
        } catch {
            /* The next scheduled refresh retries; the feed indicator already shows connection problems. */
        } finally {
            refreshing.current = false;
        }
    }, [announceSettlements, refreshWallet]);

    useEffect(() => {
        const channel = userId ? getEcho()?.private(`users.${userId}`) : null;
        channel?.listen('.position.changed', () => void refresh());

        return () => {
            if (userId) getEcho()?.leave(`users.${userId}`);
        };
    }, [userId, refresh]);

    const hasExpired = open.some((position) => new Date(position.expires_at).getTime() <= Date.now());

    useEffect(() => {
        if (open.length === 0) return;

        const timer = window.setInterval(() => void refresh(), hasExpired ? 2000 : 5000);

        return () => window.clearInterval(timer);
    }, [open.length, hasExpired, refresh]);

    useEffect(() => {
        if (open.length === 0) return;

        const earliest = Math.min(...open.map((position) => new Date(position.expires_at).getTime()));
        const timer = window.setTimeout(() => void refresh(), Math.max(0, earliest - Date.now()) + 1500);

        return () => window.clearTimeout(timer);
    }, [open, refresh]);

    const hasFreshQuote = useQuoteIsFresh(selectedId);

    const selectAsset = useCallback((asset: Asset) => {
        setSelectedId(asset.id);
        setMobileTab('chart');
        setRecentIds((current) => [asset.id, ...current.filter((id) => id !== asset.id)].slice(0, 8));
        void api(`/assets/${asset.id}/view`, { method: 'POST' }).catch(() => undefined);
    }, []);

    // Side containers (assets, analysis, history) ask for an asset on the chart.
    useEffect(() => {
        const onSelect = (event: Event) => {
            const asset = assets.find((candidate) => candidate.id === (event as CustomEvent<{ assetId: number }>).detail?.assetId);

            if (asset) selectAsset(asset);
        };
        window.addEventListener('select-asset', onSelect);

        return () => window.removeEventListener('select-asset', onSelect);
    }, [assets, selectAsset]);

    // Lets containers such as the analysis follow the asset on the chart.
    useEffect(() => {
        setChartAsset(selectedId);

        return () => setChartAsset(null);
    }, [selectedId, setChartAsset]);

    const toggleFavorite = useCallback((asset: Asset) => {
        const next = !asset.is_favorite;
        setAssets((current) => current.map((item) => (item.id === asset.id ? { ...item, is_favorite: next } : item)));
        void api(`/assets/${asset.id}/favorite`, {
            method: next ? 'PUT' : 'DELETE',
        }).catch(() => {
            setAssets((current) => current.map((item) => (item.id === asset.id ? { ...item, is_favorite: !next } : item)));
        });
    }, []);

    const onOpened = useCallback(
        (position: Position) => {
            knownOpenIds.current.add(position.id);
            setOpen((current) => [...current.filter((item) => item.id !== position.id), position]);
            push({
                tone: 'info',
                title: t('opened', { direction: position.direction === 'call' ? 'CALL' : 'PUT', symbol: position.symbol }),
                detail: t('entry', { price: formatPrice(position.entry_price) }),
            });
            void refresh();
        },
        [push, refresh],
    );

    const [assetsKeptOpen, toggleAssets] = useStoredFlag('trade-assets-open', false);
    const assetsOpen = assetsKeptOpen || tourStep === 'list';
    const [positionsOpen, togglePositions] = useStoredFlag('trade-positions-open', false);

    // On large screens the list slides beside the chart; on phones it is its own tab.
    const onAssetsClick = useCallback(() => {
        if (window.matchMedia('(min-width: 1024px)').matches) {
            toggleAssets();
        } else {
            // Held sideways the list opens beside the chart, so the same button closes it.
            setMobileTab((current) => (current === 'assets' ? 'chart' : 'assets'));
        }
    }, [toggleAssets]);

    const panelVisibility = (tab: MobileTab) => (mobileTab === tab ? 'flex' : 'hidden');

    const tabs = [
        { key: 'chart', label: t('chart'), icon: ChartCandlestick, count: 0 },
        { key: 'assets', label: t('assets'), icon: List, count: 0 },
        { key: 'positions', label: t('positions', { count: open.length }), icon: Layers, count: open.length },
    ] as const;

    const landscapeTabs = (
        <div className="flex items-center gap-0.5 rounded-xl border border-ink-800 bg-ink-950 p-0.5" role="group" aria-label={t('sections')}>
            {tabs.map((tab) => (
                <button
                    key={tab.key}
                    type="button"
                    aria-label={tab.label}
                    title={tab.label}
                    aria-pressed={mobileTab === tab.key}
                    onClick={() => setMobileTab(tab.key)}
                    className={`relative grid h-7 w-9 place-items-center rounded-lg transition-colors ${mobileTab === tab.key ? 'bg-ink-700 text-accent' : 'text-text-3 hover:text-text-1'}`}
                >
                    <tab.icon size={16} aria-hidden="true" />
                    {tab.count > 0 && <span className="numeric absolute top-0 right-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-accent px-0.5 text-[9px] leading-none font-bold text-on-accent">{tab.count}</span>}
                </button>
            ))}
        </div>
    );

    return (
        <AppLayout fullHeight landscapeTabs={landscapeTabs}>
            <Head title={t('trade')} />
            <div className="flex h-full min-h-0 flex-col lg:flex-row land:flex-row">
                <div className="flex shrink-0 gap-1 border-b border-ink-800 bg-ink-900 p-2 lg:hidden land:hidden" role="group" aria-label={t('sections')}>
                    {tabs.map((tab) => (
                        <button key={tab.key} type="button" className="chip h-8 flex-1" aria-pressed={mobileTab === tab.key} onClick={() => setMobileTab(tab.key)}>
                            {tab.label}
                        </button>
                    ))}
                </div>

                <aside
                    className={`${panelVisibility('assets')} min-h-0 flex-1 flex-col border-ink-800 bg-ink-900 land:w-[250px] land:flex-none land:border-r lg:flex lg:flex-none lg:overflow-hidden lg:transition-[width] lg:duration-300 lg:ease-out ${assetsOpen ? 'lg:w-[264px] lg:border-r' : 'lg:w-0'}`}
                    aria-label={t('assets')}
                    data-tour="list"
                    inert={!assetsOpen && mobileTab !== 'assets' ? true : undefined}
                >
                    <div className="flex min-h-0 w-full flex-1 flex-col lg:w-[264px]">
                        <AssetList assets={assets} categories={categories} recentIds={recentIds} selectedId={selectedId} onSelect={selectAsset} onToggleFavorite={toggleFavorite} />
                    </div>
                </aside>

                <div className={`${mobileTab === 'assets' ? 'hidden land:flex' : 'flex'} min-h-0 min-w-0 flex-1 flex-col lg:flex`}>
                    <section className={`${mobileTab === 'chart' ? 'flex' : mobileTab === 'assets' ? 'hidden land:flex' : 'hidden'} min-h-0 min-w-0 flex-1 flex-col bg-ink-900 land:flex-row lg:flex`} aria-label={t('chart')}>
                        {selected && (
                            <>
                                <div className="min-h-0 min-w-0 flex-1">
                                    <PriceChart key={selected.id} asset={selected} positions={open} onAssetClick={onAssetsClick} assetsOpen={assetsOpen} onToggleFavorite={toggleFavorite} />
                                </div>
                                <div className={`thin-scroll shrink-0 border-t border-ink-800 lg:hidden land:w-[164px] land:overflow-y-auto land:border-t-0 land:border-l ${mobileTab === 'assets' ? 'land:hidden' : ''}`}>
                                    <TicketArea key={selected.id} asset={selected} wallet={wallet} rules={rules} hasFreshQuote={hasFreshQuote} onOpened={onOpened} variant="compact" />
                                </div>
                            </>
                        )}
                    </section>

                    <section
                        className={`${panelVisibility('positions')} min-h-0 min-w-0 flex-1 flex-col border-ink-800 bg-ink-900 overflow-hidden lg:flex lg:flex-none lg:border-t lg:transition-[height] lg:duration-300 lg:ease-out motion-reduce:transition-none ${positionsOpen ? 'lg:h-[220px]' : 'lg:h-[41px]'}`}
                        aria-label={t('trades')}
                    >
                        <PositionsPanel open={open} closed={closed} collapsed={!positionsOpen} onToggleCollapsed={togglePositions} />
                    </section>
                </div>

                <aside className="thin-scroll hidden min-h-0 w-[196px] shrink-0 flex-col overflow-y-auto border-l border-ink-800 bg-ink-900 lg:flex" aria-label={t('ticket')}>
                    {selected && <TicketArea key={selected.id} asset={selected} wallet={wallet} rules={rules} hasFreshQuote={hasFreshQuote} onOpened={onOpened} variant="full" />}
                </aside>
            </div>
            <WelcomeTour show={showTour} onStep={setTourStep} />
        </AppLayout>
    );
}
