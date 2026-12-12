import { CalendarDays, Globe, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AssetIcon, CurrencyFlag } from '@/components/ui/AssetIcon';
import { api } from '@/lib/api';
import { describeEvent, IMPACT_LABELS, translatedEventTitle } from '@/lib/economicEvents';
import { dayKey, formatPercent, formatPrice, formatTime, formatWeekday } from '@/lib/format';
import type { Asset, CalendarEvent, CalendarResponse, Paginated } from '@/lib/types';
import { useMarket } from '@/stores/market';
import { openAssetOnChart } from '@/stores/sidePanel';
import { PanelDetail } from './PanelDetail';
import { PanelMessage, PanelSelect, PanelShell, PanelSkeleton } from './PanelShell';

type ImpactFilter = 'all' | 'medium' | 'high';

/** The server reads the feed every few minutes; the panel asks it again as often. */
const REFRESH_MS = 5 * 60_000;

const CURRENCY_NAMES: Record<string, string> = {
    USD: 'Estados Unidos',
    EUR: 'Zona do Euro',
    GBP: 'Reino Unido',
    JPY: 'Japão',
    AUD: 'Austrália',
    NZD: 'Nova Zelândia',
    CAD: 'Canadá',
    CHF: 'Suíça',
    CNY: 'China',
    ALL: 'Global',
};

function capitalized(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function eventKey(event: CalendarEvent): string {
    return `${event.at}|${event.currency}|${event.title}`;
}

function ImpactDots({ impact, size = 'size-1.5' }: { impact: number; size?: string }) {
    const tone = impact >= 3 ? 'bg-down' : impact === 2 ? 'bg-demo' : 'bg-text-2';

    return (
        <span className="flex gap-0.5" role="img" aria-label={IMPACT_LABELS[impact] ?? ''}>
            {[1, 2, 3].map((level) => (
                <span key={level} className={`${size} rounded-full ${level <= impact ? tone : 'bg-ink-600'}`} />
            ))}
        </span>
    );
}

function EventFlag({ currency, size }: { currency: string; size: number }) {
    return currency === 'ALL' ? <Globe size={size} className="text-text-3" aria-label="Global" /> : <CurrencyFlag currency={currency} size={size} />;
}

/** The platform's assets, loaded once for every event opened. */
let assetsRequest: Promise<Asset[]> | null = null;

function loadAssets(): Promise<Asset[]> {
    assetsRequest ??= api<Paginated<Asset>>('/assets?per_page=300')
        .then((page) => page.data)
        .catch(() => {
            assetsRequest = null;

            return [];
        });

    return assetsRequest;
}

/** Currency pairs of the platform that contain this currency, with live prices. */
function AffectedAssets({ currency }: { currency: string }) {
    const [assets, setAssets] = useState<Asset[] | null>(null);
    const ticks = useMarket((state) => state.ticks);

    useEffect(() => {
        let active = true;
        void loadAssets().then((loaded) => active && setAssets(loaded));

        return () => {
            active = false;
        };
    }, []);

    const affected = useMemo(() => (assets ?? []).filter((asset) => asset.category === 'forex' && asset.symbol.split('/').includes(currency)).slice(0, 12), [assets, currency]);

    if (assets === null) return <div className="skeleton mx-5 h-32 rounded-xl" />;
    if (affected.length === 0) return null;

    return (
        <section className="px-5">
            <h4 className="text-center text-[12px] text-text-3">Ativos afetados</h4>
            <ul className="mt-2.5 grid grid-cols-2 gap-2">
                {affected.map((asset) => {
                    const tick = ticks[asset.id];
                    const price = tick?.price ?? asset.quote?.price ?? null;
                    const open = tick?.open_24h ?? asset.quote?.open_24h ?? null;
                    const change = price !== null && open !== null && Number(open) > 0 ? ((Number(price) - Number(open)) / Number(open)) * 100 : (asset.quote?.change_percent ?? null);

                    return (
                        <li key={asset.id}>
                            <button type="button" className="flex w-full items-center gap-2 rounded-lg bg-ink-800 px-2.5 py-2 text-left transition-colors hover:bg-ink-700" onClick={() => openAssetOnChart(asset.id)}>
                                <AssetIcon symbol={asset.symbol} category={asset.category} size={26} />
                                <span className="min-w-0 flex-1 leading-tight">
                                    <span className="block truncate text-[12.5px] font-semibold">{asset.symbol}</span>
                                    <span className="numeric block text-[10.5px] text-text-3">{formatPrice(price)}</span>
                                </span>
                                <span className={`numeric text-[12px] font-semibold ${change === null ? 'text-text-3' : change >= 0 ? 'text-up' : 'text-down'}`}>{formatPercent(change)}</span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

function EventDetail({ event, onClose }: { event: CalendarEvent; onClose: () => void }) {
    const title = translatedEventTitle(event.title) ?? event.title;
    const released = new Date(event.at).getTime() <= Date.now();

    return (
        <PanelDetail label={title} onClose={onClose}>
            <header className="relative border-b border-ink-800 px-5 pt-5 pb-4">
                <button type="button" aria-label="Fechar" className="absolute top-3 right-3 grid size-8 place-items-center rounded-lg text-text-3 hover:bg-ink-800 hover:text-text-1" onClick={onClose}>
                    <X size={17} aria-hidden="true" />
                </button>
                <div className="flex items-center gap-2 pr-10 text-[11.5px] text-text-3">
                    <EventFlag currency={event.currency} size={16} />
                    <span className="font-semibold">{CURRENCY_NAMES[event.currency] ?? event.currency}</span>
                    <span>· {event.currency}</span>
                </div>
                <h3 className="mt-2 pr-8 text-[17px] leading-snug font-bold">{title}</h3>
                <p className="mt-1 text-[12px] text-text-3">
                    Em {capitalized(formatWeekday(event.at).split(',')[0])} às {formatTime(event.at)}
                </p>
            </header>

            <dl className="grid grid-cols-3 bg-ink-850 py-4 text-center">
                <div>
                    <dt className="text-[11px] text-text-3">Agora</dt>
                    <dd className="numeric mt-1 text-[19px] font-semibold" title={released ? 'A fonte do calendário não publica o resultado divulgado.' : 'Ainda não divulgado.'}>
                        —
                    </dd>
                </div>
                <div>
                    <dt className="text-[11px] text-text-3">Previsão</dt>
                    <dd className="numeric mt-1 text-[19px] font-semibold">{event.forecast ?? '—'}</dd>
                </div>
                <div>
                    <dt className="text-[11px] text-text-3">Anterior</dt>
                    <dd className="numeric mt-1 text-[19px] font-semibold">{event.previous ?? '—'}</dd>
                </div>
            </dl>

            <div className="flex flex-col items-center gap-1.5 py-5">
                <span className="text-[12px] text-text-3">Volatilidade</span>
                <span className="flex items-center gap-2.5 text-[17px] font-semibold">
                    <ImpactDots impact={event.impact} size="size-2" />
                    {IMPACT_LABELS[event.impact] ?? 'Importância baixa'}
                </span>
            </div>

            <AffectedAssets currency={event.currency} />

            <section className="mx-5 mt-5 border-t border-ink-800 pt-5 pb-6">
                <h4 className="text-center text-[16px] font-semibold">Sobre este indicador</h4>
                <p className="mt-3 text-[13.5px] leading-relaxed text-text-2">{describeEvent(event.title, event.currency)}</p>
                {title !== event.title && (
                    <p className="mt-3 text-[11.5px] text-text-3">
                        Nome original: <span lang="en">{event.title}</span>
                    </p>
                )}
            </section>
        </PanelDetail>
    );
}

/**
 * The week's economic calendar: every release and speech that can move the
 * currencies, from the calendar feed. A click opens the event beside the panel.
 */
export function AnalysisPanel() {
    const [calendar, setCalendar] = useState<CalendarResponse | null>(null);
    const [failed, setFailed] = useState(false);
    const [impact, setImpact] = useState<ImpactFilter>('medium');
    const [showPast, setShowPast] = useState(false);
    const [openKey, setOpenKey] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        const load = () =>
            api<CalendarResponse>('/market/calendar')
                .then((data) => {
                    if (!active) return;

                    setCalendar(data);
                    setFailed(false);
                })
                .catch(() => active && setFailed(true));

        void load();
        const timer = window.setInterval(() => void load(), REFRESH_MS);

        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, []);

    const today = dayKey(new Date());

    const allDays = useMemo(() => {
        const minimum = impact === 'high' ? 3 : impact === 'medium' ? 2 : 0;
        const groups = new Map<string, CalendarEvent[]>();

        for (const event of calendar?.events ?? []) {
            if (event.impact < minimum) continue;

            const key = dayKey(event.at);
            groups.set(key, [...(groups.get(key) ?? []), event]);
        }

        return [...groups.entries()];
    }, [calendar, impact]);

    // Days already gone are folded away, unless nothing else is left this week.
    const upcoming = allDays.filter(([key]) => key >= today);
    const pastCount = allDays.length - upcoming.length;
    const days = showPast || upcoming.length === 0 ? allDays : upcoming;
    const opened = calendar?.events.find((event) => eventKey(event) === openKey) ?? null;
    const closeDetail = useCallback(() => setOpenKey(null), []);

    return (
        <PanelShell title="Calendário econômico">
            {failed || calendar?.status === 'unavailable' ? (
                <PanelMessage icon={<CalendarDays size={20} aria-hidden="true" />} title="Calendário indisponível no momento.">
                    A fonte do calendário econômico não respondeu. Tente de novo em alguns minutos.
                </PanelMessage>
            ) : calendar === null ? (
                <PanelSkeleton rows={7} />
            ) : (
                <div className="flex flex-col">
                    <div className="border-b border-ink-800 p-3">
                        <PanelSelect
                            label="Impacto"
                            value={impact}
                            onChange={setImpact}
                            options={[
                                { value: 'all', label: 'Todos os eventos' },
                                { value: 'medium', label: 'Impacto médio e alto' },
                                { value: 'high', label: 'Só impacto alto' },
                            ]}
                        />
                        {calendar.status === 'stale' && <p className="mt-2 text-[11px] text-demo">A fonte não respondeu na última atualização; mostrando a versão anterior.</p>}
                    </div>

                    {pastCount > 0 && upcoming.length > 0 && (
                        <button type="button" className="border-b border-ink-800 px-3 py-2 text-left text-[11.5px] font-semibold text-text-3 hover:text-text-1" onClick={() => setShowPast((current) => !current)}>
                            {showPast ? 'Esconder dias anteriores' : `Ver ${pastCount === 1 ? 'o dia anterior' : `os ${pastCount} dias anteriores`} da semana`}
                        </button>
                    )}

                    {days.length === 0 ? (
                        <PanelMessage icon={<CalendarDays size={20} aria-hidden="true" />} title="Nenhum evento com esse filtro nesta semana." />
                    ) : (
                        days.map(([key, events]) => (
                            <section key={key}>
                                <h3 className="sticky top-0 z-10 flex items-center gap-2 border-b border-ink-800 bg-ink-850/95 px-3 py-2 text-[12px] font-bold text-text-1 backdrop-blur">
                                    {capitalized(formatWeekday(events[0].at))}
                                    {key === today && <span className="rounded bg-accent px-1.5 py-px text-[9.5px] tracking-wide text-on-accent uppercase">Hoje</span>}
                                </h3>
                                <ul>
                                    {events.map((event) => {
                                        const id = eventKey(event);
                                        const selected = id === openKey;

                                        return (
                                            <li key={id}>
                                                <button
                                                    type="button"
                                                    aria-pressed={selected}
                                                    className={`relative flex w-full items-start gap-2.5 border-b border-ink-800 px-3 py-3 text-left transition-colors ${selected ? 'bg-ink-800' : 'hover:bg-ink-850'}`}
                                                    onClick={() => setOpenKey(selected ? null : id)}
                                                >
                                                    {selected && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden="true" />}
                                                    <span className="mt-0.5 shrink-0">
                                                        <EventFlag currency={event.currency} size={20} />
                                                    </span>
                                                    <span className="min-w-0 flex-1 text-[13.5px] leading-snug font-medium text-text-1">{translatedEventTitle(event.title) ?? event.title}</span>
                                                    <span className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5">
                                                        <span className="numeric text-[12.5px] font-semibold text-text-1">{formatTime(event.at)}</span>
                                                        <ImpactDots impact={event.impact} size="size-2" />
                                                    </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </section>
                        ))
                    )}

                    <p className="px-3 py-3 text-[10.5px] leading-relaxed text-text-3">Fonte: Forex Factory · atualizado a cada poucos minutos · horários no seu fuso.</p>
                </div>
            )}

            {opened && <EventDetail key={eventKey(opened)} event={opened} onClose={closeDetail} />}
        </PanelShell>
    );
}
