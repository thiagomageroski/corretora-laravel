import { usePage } from '@inertiajs/react';
import { ArrowDown, ArrowUp, BriefcaseBusiness } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AssetIcon, LivePrice, Money } from '@/components/ui';
import { api } from '@/lib/api';
import { formatCents, formatCountdown, formatPrice } from '@/lib/format';
import type { Paginated, Position, SharedProps } from '@/lib/types';
import { useMarket } from '@/stores/market';
import { openAssetOnChart } from '@/stores/sidePanel';
import { useWallet } from '@/stores/wallet';
import { FullPageLink, PanelMessage, PanelShell, PanelSkeleton } from './PanelShell';

const ACCOUNT_LABELS = { real: 'Conta real', demo: 'Conta demo' } as const;

/**
 * What the position would pay if it expired at the current price. Only an
 * estimate: the result is decided by the server at expiry.
 */
function projection(position: Position, price: number | null): { cents: number; tone: 'up' | 'down' | 'neutral' } {
    const entry = Number(position.entry_price);

    if (price === null || !Number.isFinite(entry) || price === entry) return { cents: 0, tone: 'neutral' };

    const winning = position.direction === 'call' ? price > entry : price < entry;

    return winning ? { cents: Math.floor((position.stake_cents * position.payout_rate_bps) / 10_000), tone: 'up' } : { cents: -position.stake_cents, tone: 'down' };
}

function OpenRow({ position, now }: { position: Position; now: number }) {
    const tick = useMarket((state) => state.ticks[position.asset_id]);
    const price = tick ? Number(tick.price) : null;
    const estimate = projection(position, price);
    const remaining = new Date(position.expires_at).getTime() - now;
    const total = new Date(position.expires_at).getTime() - new Date(position.opened_at).getTime();
    const progress = total > 0 ? Math.min(100, Math.max(0, 100 - (remaining / total) * 100)) : 100;
    const isCall = position.direction === 'call';

    return (
        <li className="border-b border-ink-800">
            <button type="button" className="flex w-full flex-col gap-2 px-3 py-3 text-left transition-colors hover:bg-ink-850" onClick={() => openAssetOnChart(position.asset_id)}>
                <span className="flex w-full items-center gap-2.5">
                    <AssetIcon symbol={position.symbol} size={24} />
                    <span className="min-w-0 flex-1 leading-tight">
                        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                            {position.symbol}
                            {isCall ? <ArrowUp size={13} className="text-up" aria-label="CALL" /> : <ArrowDown size={13} className="text-down" aria-label="PUT" />}
                        </span>
                        <span className="numeric block text-[10.5px] text-text-3">
                            Entrada {formatPrice(position.entry_price)}
                            {price !== null && (
                                <>
                                    {' · agora '}
                                    <LivePrice price={tick?.price} className="inline px-0 text-[10.5px]" />
                                </>
                            )}
                        </span>
                    </span>
                    <span className="shrink-0 text-right leading-tight">
                        <span className="numeric block text-[13px] font-semibold">{formatCents(position.stake_cents)}</span>
                        <span className={`numeric block text-[11px] ${estimate.tone === 'up' ? 'text-up' : estimate.tone === 'down' ? 'text-down' : 'text-text-3'}`}>
                            {estimate.cents > 0 ? '+' : estimate.cents < 0 ? '−' : ''}
                            {formatCents(Math.abs(estimate.cents))}
                        </span>
                    </span>
                </span>
                <span className="flex w-full items-center gap-2">
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-ink-800">
                        <span className={`block h-full rounded-full transition-[width] duration-1000 ease-linear ${estimate.tone === 'down' ? 'bg-down' : 'bg-up'}`} style={{ width: `${progress}%` }} />
                    </span>
                    <span className="numeric w-12 shrink-0 text-right text-[11px] text-text-2">{remaining > 0 ? formatCountdown(remaining) : 'Apurando'}</span>
                </span>
            </button>
        </li>
    );
}

/**
 * The account in use at a glance: balance, money in open operations and each
 * open operation with its countdown and the result it would have now.
 */
export function PortfolioPanel() {
    const { props } = usePage<SharedProps>();
    const wallet = useWallet((state) => state.summary) ?? props.activeWallet;
    const refreshWallet = useWallet((state) => state.refresh);
    const [open, setOpen] = useState<Position[] | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const environment = wallet?.environment ?? 'demo';

    useEffect(() => {
        let active = true;
        const load = () =>
            api<Paginated<Position>>('/positions?status=open')
                .then((response) => active && setOpen(response.data))
                .catch(() => active && setOpen((current) => current ?? []));

        void load();
        const poll = window.setInterval(() => {
            void load();
            void refreshWallet().catch(() => undefined);
        }, 4_000);
        const clock = window.setInterval(() => setNow(Date.now()), 1_000);

        return () => {
            active = false;
            window.clearInterval(poll);
            window.clearInterval(clock);
        };
    }, [refreshWallet]);

    const estimateTotal = (open ?? []).reduce((sum, position) => sum + position.stake_cents, 0);

    return (
        <PanelShell title="Portfólio total" footer={<FullPageLink href="/dashboard">Abrir painel completo</FullPageLink>}>
            <div className="border-b border-ink-800 p-3">
                <div className="rounded-xl border border-ink-800 bg-ink-950/60 p-3.5">
                    <div className={`text-[10px] font-bold tracking-wider uppercase ${environment === 'real' ? 'text-real' : 'text-demo'}`}>{ACCOUNT_LABELS[environment]}</div>
                    <Money cents={(wallet?.available_cents ?? 0) + (wallet?.reserved_cents ?? 0)} className="mt-1 block text-[24px] leading-tight font-semibold" />
                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11.5px]">
                        <div>
                            <div className="text-text-3">Disponível</div>
                            <Money cents={wallet?.available_cents ?? 0} className="font-semibold" />
                        </div>
                        <div>
                            <div className="text-text-3">Em operações</div>
                            <Money cents={wallet?.reserved_cents ?? estimateTotal} className="font-semibold" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between px-3 pt-3 pb-1.5">
                <span className="text-[11px] font-bold tracking-wide text-text-3 uppercase">Operações abertas</span>
                {open !== null && <span className="numeric rounded-md bg-ink-800 px-1.5 text-[11px] font-semibold text-text-2">{open.length}</span>}
            </div>

            {open === null ? (
                <PanelSkeleton rows={3} />
            ) : open.length === 0 ? (
                <PanelMessage icon={<BriefcaseBusiness size={20} aria-hidden="true" />} title="Nenhuma operação aberta">
                    Escolha um ativo no gráfico e toque em CALL ou PUT. Suas operações em andamento aparecem aqui com o tempo restante.
                </PanelMessage>
            ) : (
                <>
                    <ul>
                        {open.map((position) => (
                            <OpenRow key={position.id} position={position} now={now} />
                        ))}
                    </ul>
                    <p className="px-3 py-2.5 text-[10.5px] leading-relaxed text-text-3">O valor à direita é uma estimativa pelo preço atual. O resultado oficial é apurado pelo servidor no vencimento.</p>
                </>
            )}
        </PanelShell>
    );
}
