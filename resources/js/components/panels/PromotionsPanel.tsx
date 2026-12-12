import { Check, Copy, Gift, TicketPercent, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/ui';
import { bonusPercent } from '@/components/wallet/CouponField';
import { ApiError, api } from '@/lib/api';
import { formatCents, formatDate, formatDateTime, formatTimeLeft } from '@/lib/format';
import type { BonusGrant, Coupon, PromotionsOverview } from '@/lib/types';
import { useCoupons } from '@/stores/coupons';
import { openDeposit } from '@/stores/sidePanel';
import { useToasts } from '@/stores/toasts';
import { useWallet } from '@/stores/wallet';
import { PanelDetail } from './PanelDetail';
import { PanelMessage, PanelShell, PanelSkeleton, PanelTabs } from './PanelShell';

type Tab = 'available' | 'history';

const GRANT_STATUS: Record<BonusGrant['status'], { label: string; tone: string }> = {
    active: { label: 'Em andamento', tone: 'bg-accent/10 text-accent' },
    completed: { label: 'Concluído', tone: 'bg-up-soft text-up' },
    canceled: { label: 'Cancelado', tone: 'bg-ink-800 text-text-3' },
    exhausted: { label: 'Saldo esgotado', tone: 'bg-ink-800 text-text-3' },
    reversed: { label: 'Estornado', tone: 'bg-down-soft text-down' },
};

function daysLeft(iso: string): number {
    return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

/** A coupon as the reference brokers show it: code label, title, expiry and a ticket in the corner. */
function CouponCard({ coupon, selected, onOpen }: { coupon: Coupon; selected: boolean; onOpen: () => void }) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            className={`group relative w-full overflow-hidden rounded-xl border bg-ink-850 p-3.5 pr-14 text-left transition-colors ${selected ? 'border-accent bg-accent/[0.06]' : 'border-accent/45 hover:border-accent hover:bg-ink-800'}`}
            onClick={onOpen}
        >
            {selected && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden="true" />}
            <div className="text-[11px] text-text-3">
                Código promocional {coupon.personal && <span className="font-semibold text-accent">Exclusivo</span>}
                {coupon.reserved && <span className="ml-1 font-semibold text-demo">· PIX aguardando</span>}
            </div>
            <div className="mt-0.5 text-[15px] leading-snug font-bold">{coupon.title}</div>
            <div className="mt-3 text-[11px] text-text-3">{coupon.ends_at ? `Até ${formatDate(coupon.ends_at)}` : 'Sem data para acabar'}</div>
            <span className="absolute -right-3 -bottom-3 grid size-14 place-items-center rounded-full bg-accent text-on-accent transition-transform group-hover:scale-105" aria-hidden="true">
                <TicketPercent size={20} className="-translate-x-1 -translate-y-1 -rotate-12" />
            </span>
        </button>
    );
}

/**
 * The coupon opened beside the panel (over the chart on a desktop, the whole
 * screen on a phone): code to copy, deposit button and the rules.
 */
function CouponDetail({ coupon, rollover, onClose }: { coupon: Coupon; rollover: number; onClose: () => void }) {
    const [tab, setTab] = useState<'how' | 'info'>('how');
    const [copied, setCopied] = useState(false);
    const push = useToasts((state) => state.push);
    const percent = bonusPercent(coupon.bonus_bps);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(coupon.code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            push({
                tone: 'neutral',
                title: `Código: ${coupon.code}`,
                detail: 'Copie o código manualmente.',
            });
        }
    };

    return (
        <PanelDetail label={coupon.title} onClose={onClose}>
            <header className="relative overflow-hidden bg-[radial-gradient(120%_140%_at_100%_0%,color-mix(in_srgb,var(--color-accent)_38%,transparent),transparent_60%),linear-gradient(135deg,#1d2410,var(--color-ink-900))] px-5 pt-5 pb-5">
                <Gift size={96} strokeWidth={1.25} className="pointer-events-none absolute top-6 -right-4 rotate-12 text-accent/15" aria-hidden="true" />
                <button type="button" aria-label="Fechar" className="absolute top-3 right-3 grid size-8 place-items-center rounded-lg bg-black/30 text-text-1 hover:bg-black/50" onClick={onClose}>
                    <X size={17} aria-hidden="true" />
                </button>
                <h3 className="relative max-w-[80%] text-[19px] leading-tight font-bold">{coupon.title}</h3>
                <p className="relative mt-1.5 max-w-[85%] text-[13px] leading-relaxed text-text-1/90">
                    Receba {percent} de bônus (até {formatCents(coupon.max_bonus_cents)}) em um depósito de {formatCents(coupon.min_deposit_cents)} ou mais.
                </p>

                <div className="relative mt-4 grid gap-2.5 min-[420px]:grid-cols-2">
                    <button
                        type="button"
                        className="flex h-11 items-center justify-center gap-2 rounded-lg border border-dashed border-text-3/70 bg-black/30 px-3 font-mono text-[13px] font-bold tracking-wide hover:border-text-1"
                        onClick={() => void copy()}
                        aria-label={`Copiar código ${coupon.code}`}
                    >
                        <span className="truncate">{coupon.code}</span>
                        {copied ? <Check size={15} className="shrink-0 text-up" aria-hidden="true" /> : <Copy size={15} className="shrink-0 text-text-2" aria-hidden="true" />}
                    </button>
                    <button type="button" className="btn btn-primary h-11" disabled={coupon.reserved} onClick={() => openDeposit(coupon.code)}>
                        Depositar
                    </button>
                </div>
                <p className="relative mt-2.5 text-[11.5px] text-text-2">
                    {coupon.ends_at ? (
                        <>
                            Até {formatDate(coupon.ends_at)} · {daysLeft(coupon.ends_at) <= 1 ? `termina em ${formatTimeLeft(new Date(coupon.ends_at).getTime() - Date.now())}` : `${daysLeft(coupon.ends_at)} dias restantes`}
                        </>
                    ) : (
                        'Sem data para acabar'
                    )}
                    {coupon.reserved && <span className="block text-demo">Este cupom está em um PIX aguardando pagamento.</span>}
                </p>
            </header>

            <div className="grid grid-cols-2 border-b border-ink-800 px-5" role="tablist" aria-label="Detalhes do cupom">
                {(
                    [
                        ['how', 'Instrução'],
                        ['info', 'Informações'],
                    ] as const
                ).map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        role="tab"
                        aria-selected={tab === value}
                        className={`relative h-12 text-[12px] font-bold tracking-wide uppercase ${tab === value ? 'text-accent' : 'text-text-3 hover:text-text-1'}`}
                        onClick={() => setTab(value)}
                    >
                        {label}
                        {tab === value && <span className="absolute inset-x-6 bottom-0 h-[2px] rounded-full bg-accent" aria-hidden="true" />}
                    </button>
                ))}
            </div>

            {tab === 'how' ? (
                <div className="px-5 py-5">
                    <h4 className="text-[15px] font-semibold">Como receber o bônus de depósito?</h4>
                    <ol className="mt-4 flex flex-col gap-4">
                        {[
                            ['Clique em Depositar', `Informe um valor de ${formatCents(coupon.min_deposit_cents)} ou mais. O cupom já vai aplicado.`],
                            ['Pague o PIX', 'O bônus entra na sua conta real assim que o pagamento for confirmado.'],
                            ['Opere e libere o bônus', `Ao operar ${rollover}x o valor do depósito mais o bônus, até o valor do bônus vira dinheiro real para saque.`],
                        ].map(([title, text], index) => (
                            <li key={title} className="flex gap-3">
                                <span className="numeric grid size-7 shrink-0 place-items-center rounded-full border border-text-3/60 text-[12px] font-semibold">{index + 1}</span>
                                <span>
                                    <span className="block text-[14px] font-medium">{title}</span>
                                    <span className="mt-0.5 block text-[12.5px] leading-relaxed text-text-3">{text}</span>
                                </span>
                            </li>
                        ))}
                    </ol>
                </div>
            ) : (
                <div className="flex flex-col gap-5 px-5 py-5 text-[12.5px] leading-relaxed text-text-2">
                    <div>
                        <h4 className="text-[14px] font-semibold text-text-1">Expiração</h4>
                        <p className="mt-1">{coupon.ends_at ? `O código promocional expira em ${formatDateTime(coupon.ends_at)}.` : 'Este código não tem data para expirar.'}</p>
                    </div>
                    <div>
                        <h4 className="text-[14px] font-semibold text-text-1">Leia mais</h4>
                        <ul className="mt-1 flex list-disc flex-col gap-1.5 pl-4">
                            <li>
                                Bônus de {percent} do depósito, até {formatCents(coupon.max_bonus_cents)}. Depósito mínimo de {formatCents(coupon.min_deposit_cents)}.
                            </li>
                            <li>Meta de volume: {rollover}x o valor depositado mais o bônus. Contam operações na conta real encerradas com lucro ou perda.</li>
                            <li>Seu dinheiro real é usado primeiro nas operações. O saldo de bônus é usado depois e pode aumentar ou diminuir com os resultados.</li>
                            <li>Ao atingir a meta, o saldo de bônus, até o valor do bônus recebido, vira dinheiro real e pode ser sacado. O que passar disso é retirado.</li>
                            <li>O saldo de bônus não pode ser sacado nem usado em inscrições de torneios. Seu dinheiro real continua livre para saque.</li>
                            <li>Cada cupom vale uma vez por cliente. Você pode ter mais de um bônus em andamento; a meta do mais antigo é preenchida primeiro.</li>
                            <li>Você pode cancelar o bônus a qualquer momento em Promoção. O saldo de bônus é retirado e seu dinheiro real permanece.</li>
                        </ul>
                    </div>
                </div>
            )}
        </PanelDetail>
    );
}

function Bar({ value, total, label }: { value: number; total: number; label: string }) {
    const percent = total > 0 ? Math.min(100, (value / total) * 100) : 100;

    return (
        <div className="h-1.5 overflow-hidden rounded-full bg-ink-700" role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </div>
    );
}

function ActiveBonus({ grant, onCancel }: { grant: BonusGrant; onCancel: () => void }) {
    return (
        <article className="rounded-xl border border-accent/30 bg-accent/[0.05] p-3.5">
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold">{grant.title}</div>
                    <div className="numeric text-[11px] text-text-3">
                        {grant.code} · {formatDate(grant.activated_at)}
                    </div>
                </div>
                <span className="numeric shrink-0 text-right">
                    <span className="block text-[10px] tracking-wide text-text-3 uppercase">Saldo de bônus</span>
                    <span className="block text-[14px] font-semibold text-accent">{formatCents(grant.balance_cents)}</span>
                </span>
            </div>
            <div className="mt-3">
                <Bar value={grant.turnover_cents} total={grant.required_turnover_cents} label="Volume operado" />
                <div className="numeric mt-1 flex justify-between text-[11px] text-text-3">
                    <span>Operado {formatCents(grant.turnover_cents)}</span>
                    <span>Meta {formatCents(grant.required_turnover_cents)}</span>
                </div>
            </div>
            {grant.has_open_trades && <p className="mt-2 text-[11px] text-text-3">Há operações abertas com saldo deste bônus.</p>}
            <button type="button" className="mt-2 text-[11.5px] font-semibold text-down hover:underline" onClick={onCancel}>
                Cancelar bônus
            </button>
        </article>
    );
}

function HistoryRow({ grant }: { grant: BonusGrant }) {
    const status = GRANT_STATUS[grant.status];

    return (
        <li className="border-b border-ink-800 px-3 py-3">
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold">{grant.title}</div>
                    <div className="numeric text-[11px] text-text-3">
                        {grant.code} · usado em {formatDate(grant.activated_at)}
                    </div>
                </div>
                <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${status.tone}`}>{status.label}</span>
            </div>
            <dl className="numeric mt-2 grid grid-cols-3 gap-2 text-[11px]">
                <div>
                    <dt className="text-text-3">Depósito</dt>
                    <dd className="font-semibold">{formatCents(grant.deposit_cents)}</dd>
                </div>
                <div>
                    <dt className="text-text-3">Bônus</dt>
                    <dd className="font-semibold text-accent">+{formatCents(grant.bonus_cents)}</dd>
                </div>
                <div>
                    <dt className="text-text-3">Liberado</dt>
                    <dd className="font-semibold">{grant.converted_cents === null ? '—' : formatCents(grant.converted_cents)}</dd>
                </div>
            </dl>
        </li>
    );
}

/**
 * Deposit bonuses: the client's coupons as cards (the code is entered only at
 * deposit time), the bonuses in progress and the history. Coupons simply show
 * up here when earned; how they are earned is never shown.
 */
export function PromotionsPanel() {
    const push = useToasts((state) => state.push);
    const refreshWallet = useWallet((state) => state.refresh);
    const setCouponsWaiting = useCoupons((state) => state.set);
    const [tab, setTab] = useState<Tab>('available');
    const [overview, setOverview] = useState<PromotionsOverview | null>(null);
    const [failed, setFailed] = useState(false);
    const [openCode, setOpenCode] = useState<string | null>(null);
    const [canceling, setCanceling] = useState<BonusGrant | null>(null);
    const [sending, setSending] = useState(false);

    const load = useCallback(async () => {
        try {
            const received = await api<PromotionsOverview>('/promotions');
            setOverview(received);
            setCouponsWaiting(received.coupons.filter((coupon) => !coupon.reserved).length);
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, [setCouponsWaiting]);

    useEffect(() => {
        void load();
    }, [load]);

    const closeDetail = useCallback(() => setOpenCode(null), []);
    const opened = overview?.coupons.find((coupon) => coupon.code === openCode) ?? null;

    const cancel = async () => {
        if (!canceling) return;

        setSending(true);

        try {
            await api(`/bonuses/${canceling.id}/cancel`, { method: 'POST' });
            push({
                tone: 'neutral',
                title: 'Bônus cancelado',
                detail: 'O saldo de bônus foi retirado. Seu dinheiro real continua na conta.',
            });
            setCanceling(null);
            void load();
            void refreshWallet().catch(() => undefined);
        } catch (exception) {
            push({
                tone: 'down',
                title: exception instanceof ApiError ? exception.message : 'Não foi possível cancelar o bônus.',
            });
        } finally {
            setSending(false);
        }
    };

    const historyCount = (overview?.history.length ?? 0) + (overview?.expired.length ?? 0);

    return (
        <PanelShell
            title="Promoção"
            toolbar={
                <PanelTabs
                    label="Promoções"
                    value={tab}
                    onChange={setTab}
                    options={[
                        { value: 'available', label: 'Disponível' },
                        { value: 'history', label: 'Histórico' },
                    ]}
                />
            }
        >
            {failed ? (
                <PanelMessage title="Não foi possível carregar as promoções.">Verifique sua conexão e tente de novo.</PanelMessage>
            ) : overview === null ? (
                <PanelSkeleton rows={4} />
            ) : tab === 'available' ? (
                <div className="flex flex-col gap-2.5 p-3">
                    {overview.coupons.length === 0 ? (
                        overview.active.length === 0 && <PanelMessage icon={<Gift size={20} aria-hidden="true" />} title="Nenhum código promocional disponível" />
                    ) : (
                        <ul className="flex flex-col gap-2.5">
                            {overview.coupons.map((coupon) => (
                                <li key={coupon.code}>
                                    <CouponCard coupon={coupon} selected={coupon.code === openCode} onOpen={() => setOpenCode(coupon.code === openCode ? null : coupon.code)} />
                                </li>
                            ))}
                        </ul>
                    )}

                    {overview.active.length > 0 && (
                        <section className="flex flex-col gap-2">
                            <h3 className="px-0.5 text-[11px] font-bold tracking-wide text-text-3 uppercase">Bônus em andamento</h3>
                            {overview.active.map((grant) => (
                                <ActiveBonus key={grant.id} grant={grant} onCancel={() => setCanceling(grant)} />
                            ))}
                            <p className="px-0.5 text-[11px] text-text-3">
                                Saldo real livre para saque: <span className="numeric font-semibold text-text-1">{formatCents(overview.real_available_cents)}</span>
                            </p>
                        </section>
                    )}
                </div>
            ) : historyCount === 0 ? (
                <PanelMessage icon={<TicketPercent size={20} aria-hidden="true" />} title="Nenhum cupom usado ainda">
                    Os cupons que você usar nos depósitos aparecem aqui.
                </PanelMessage>
            ) : (
                <ul>
                    {overview.history.map((grant) => (
                        <HistoryRow key={grant.id} grant={grant} />
                    ))}
                    {overview.expired.map((coupon) => (
                        <li key={coupon.code} className="flex items-start justify-between gap-2 border-b border-ink-800 px-3 py-3 opacity-70">
                            <div className="min-w-0">
                                <div className="truncate text-[13px] font-semibold">{coupon.title}</div>
                                <div className="numeric text-[11px] text-text-3">
                                    {coupon.code} · expirou em {coupon.ends_at ? formatDate(coupon.ends_at) : '—'}
                                </div>
                            </div>
                            <span className="shrink-0 rounded-md bg-ink-800 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-text-3 uppercase">Expirado</span>
                        </li>
                    ))}
                </ul>
            )}

            {opened && overview && <CouponDetail key={opened.code} coupon={opened} rollover={overview.rollover_multiplier} onClose={closeDetail} />}

            <Modal open={canceling !== null} title="Cancelar bônus?" onClose={() => setCanceling(null)}>
                <p className="text-[13px] leading-relaxed text-text-2">
                    O saldo de bônus (<span className="numeric font-semibold text-text-1">{formatCents(canceling?.balance_cents ?? 0)}</span>) será retirado da conta, assim como o que voltar ao bônus de operações ainda abertas. Seu dinheiro
                    real permanece. Esta ação não pode ser desfeita.
                </p>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCanceling(null)}>
                        Manter bônus
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" disabled={sending} onClick={() => void cancel()}>
                        {sending ? 'Cancelando…' : 'Cancelar bônus'}
                    </button>
                </div>
            </Modal>
        </PanelShell>
    );
}
