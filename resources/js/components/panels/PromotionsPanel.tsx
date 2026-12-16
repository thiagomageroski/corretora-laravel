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
import { defineMessages, labelled, rich, translator } from '@/lib/i18n';

type Tab = 'available' | 'history';

const MESSAGES = defineMessages({
    active: ['Em andamento', 'In progress', 'En curso'],
    completed: ['Concluído', 'Completed', 'Completado'],
    canceled: ['Cancelado', 'Canceled', 'Cancelado'],
    exhausted: ['Saldo esgotado', 'Balance used up', 'Saldo agotado'],
    reversed: ['Estornado', 'Reversed', 'Revertido'],
    promoCode: ['Código promocional', 'Promo code', 'Código promocional'],
    exclusive: ['Exclusivo', 'Exclusive', 'Exclusivo'],
    pixWaiting: ['· PIX aguardando', '· PIX pending', '· PIX pendiente'],
    until: ['Até {date}', 'Until {date}', 'Hasta {date}'],
    noEnd: ['Sem data para acabar', 'No end date', 'Sin fecha de fin'],
    code: ['Código: {code}', 'Code: {code}', 'Código: {code}'],
    copyManually: ['Copie o código manualmente.', 'Copy the code manually.', 'Copia el código manualmente.'],
    close: ['Fechar', 'Close', 'Cerrar'],
    offer: [
        'Receba {percent} de bônus (até {max}) em um depósito de {min} ou mais.',
        'Get a {percent} bonus (up to {max}) on a deposit of {min} or more.',
        'Recibe {percent} de bono (hasta {max}) en un depósito de {min} o más.',
    ],
    copyCode: ['Copiar código {code}', 'Copy code {code}', 'Copiar código {code}'],
    deposit: ['Depositar', 'Deposit', 'Depositar'],
    endsIn: ['termina em {time}', 'ends in {time}', 'termina en {time}'],
    daysLeft: ['{count} dias restantes', '{count} days left', '{count} días restantes'],
    reserved: ['Este cupom está em um PIX aguardando pagamento.', 'This coupon is on a PIX awaiting payment.', 'Este cupón está en un PIX pendiente de pago.'],
    details: ['Detalhes do cupom', 'Coupon details', 'Detalles del cupón'],
    how: ['Instrução', 'How it works', 'Instrucciones'],
    info: ['Informações', 'Information', 'Información'],
    howTitle: ['Como receber o bônus de depósito?', 'How do I get the deposit bonus?', '¿Cómo recibo el bono de depósito?'],
    step1: ['Clique em Depositar', 'Click Deposit', 'Haz clic en Depositar'],
    step1Text: ['Informe um valor de {amount} ou mais. O cupom já vai aplicado.', 'Enter {amount} or more. The coupon is already applied.', 'Indica un monto de {amount} o más. El cupón ya va aplicado.'],
    step2: ['Pague o PIX', 'Pay the PIX', 'Paga el PIX'],
    step2Text: ['O bônus entra na sua conta real assim que o pagamento for confirmado.', 'The bonus reaches your real account as soon as the payment is confirmed.', 'El bono entra en tu cuenta real en cuanto se confirme el pago.'],
    step3: ['Opere e libere o bônus', 'Trade and unlock the bonus', 'Opera y libera el bono'],
    step3Text: [
        'Ao operar {rollover}x o valor do depósito mais o bônus, até o valor do bônus vira dinheiro real para saque.',
        'Once you trade {rollover}x the deposit plus the bonus, up to the bonus amount becomes real money you can withdraw.',
        'Al operar {rollover}x el monto del depósito más el bono, hasta el valor del bono pasa a ser dinero real para retirar.',
    ],
    expiry: ['Expiração', 'Expiry', 'Vencimiento'],
    expiresAt: ['O código promocional expira em {date}.', 'The promo code expires on {date}.', 'El código promocional vence el {date}.'],
    neverExpires: ['Este código não tem data para expirar.', 'This code has no expiry date.', 'Este código no tiene fecha de vencimiento.'],
    readMore: ['Leia mais', 'Read more', 'Más información'],
    rule1: [
        'Bônus de {percent} do depósito, até {max}. Depósito mínimo de {min}.',
        '{percent} bonus on the deposit, up to {max}. Minimum deposit of {min}.',
        'Bono del {percent} del depósito, hasta {max}. Depósito mínimo de {min}.',
    ],
    rule2: [
        'Meta de volume: {rollover}x o valor depositado mais o bônus. Contam operações na conta real encerradas com lucro ou perda.',
        'Volume target: {rollover}x the deposited amount plus the bonus. Real-account trades closed in profit or loss count.',
        'Meta de volumen: {rollover}x el monto depositado más el bono. Cuentan las operaciones en la cuenta real cerradas con ganancia o pérdida.',
    ],
    rule3: [
        'Seu dinheiro real é usado primeiro nas operações. O saldo de bônus é usado depois e pode aumentar ou diminuir com os resultados.',
        'Your real money is used first in trades. The bonus balance is used after and can grow or shrink with the results.',
        'Tu dinero real se usa primero en las operaciones. El saldo de bono se usa después y puede aumentar o disminuir con los resultados.',
    ],
    rule4: [
        'Ao atingir a meta, o saldo de bônus, até o valor do bônus recebido, vira dinheiro real e pode ser sacado. O que passar disso é retirado.',
        'When you reach the target, the bonus balance, up to the bonus received, becomes real money and can be withdrawn. Anything above that is removed.',
        'Al alcanzar la meta, el saldo de bono, hasta el valor del bono recibido, pasa a ser dinero real y puede retirarse. Lo que exceda se retira.',
    ],
    rule5: [
        'O saldo de bônus não pode ser sacado nem usado em inscrições de torneios. Seu dinheiro real continua livre para saque.',
        'The bonus balance cannot be withdrawn or used for tournament entries. Your real money stays free to withdraw.',
        'El saldo de bono no puede retirarse ni usarse en inscripciones de torneos. Tu dinero real sigue libre para retirar.',
    ],
    rule6: [
        'Cada cupom vale uma vez por cliente. Você pode ter mais de um bônus em andamento; a meta do mais antigo é preenchida primeiro.',
        'Each coupon can be used once per client. You can have more than one bonus in progress; the oldest one’s target fills first.',
        'Cada cupón vale una vez por cliente. Puedes tener más de un bono en curso; la meta del más antiguo se completa primero.',
    ],
    rule7: [
        'Você pode cancelar o bônus a qualquer momento em Promoção. O saldo de bônus é retirado e seu dinheiro real permanece.',
        'You can cancel the bonus at any time in Promotion. The bonus balance is removed and your real money stays.',
        'Puedes cancelar el bono en cualquier momento en Promoción. El saldo de bono se retira y tu dinero real permanece.',
    ],
    bonusBalance: ['Saldo de bônus', 'Bonus balance', 'Saldo de bono'],
    volume: ['Volume operado', 'Volume traded', 'Volumen operado'],
    traded: ['Operado {amount}', 'Traded {amount}', 'Operado {amount}'],
    target: ['Meta {amount}', 'Target {amount}', 'Meta {amount}'],
    openTrades: ['Há operações abertas com saldo deste bônus.', 'There are open trades using this bonus balance.', 'Hay operaciones abiertas con saldo de este bono.'],
    cancelBonus: ['Cancelar bônus', 'Cancel bonus', 'Cancelar bono'],
    usedOn: ['usado em {date}', 'used on {date}', 'usado el {date}'],
    depositLabel: ['Depósito', 'Deposit', 'Depósito'],
    bonus: ['Bônus', 'Bonus', 'Bono'],
    released: ['Liberado', 'Released', 'Liberado'],
    bonusCanceled: ['Bônus cancelado', 'Bonus canceled', 'Bono cancelado'],
    bonusCanceledText: ['O saldo de bônus foi retirado. Seu dinheiro real continua na conta.', 'The bonus balance was removed. Your real money stays in the account.', 'El saldo de bono se retiró. Tu dinero real sigue en la cuenta.'],
    cancelFailed: ['Não foi possível cancelar o bônus.', 'Could not cancel the bonus.', 'No se pudo cancelar el bono.'],
    title: ['Promoção', 'Promotion', 'Promoción'],
    promotions: ['Promoções', 'Promotions', 'Promociones'],
    available: ['Disponível', 'Available', 'Disponible'],
    history: ['Histórico', 'History', 'Historial'],
    loadFailed: ['Não foi possível carregar as promoções.', 'Could not load the promotions.', 'No se pudieron cargar las promociones.'],
    checkConnection: ['Verifique sua conexão e tente de novo.', 'Check your connection and try again.', 'Revisa tu conexión e inténtalo de nuevo.'],
    none: ['Nenhum código promocional disponível', 'No promo codes available', 'Ningún código promocional disponible'],
    inProgress: ['Bônus em andamento', 'Bonuses in progress', 'Bonos en curso'],
    freeReal: ['Saldo real livre para saque: <amount>{amount}</amount>', 'Real balance free to withdraw: <amount>{amount}</amount>', 'Saldo real libre para retirar: <amount>{amount}</amount>'],
    noneUsed: ['Nenhum cupom usado ainda', 'No coupons used yet', 'Ningún cupón usado aún'],
    noneUsedHint: ['Os cupons que você usar nos depósitos aparecem aqui.', 'The coupons you use on deposits show up here.', 'Los cupones que uses en los depósitos aparecen aquí.'],
    expiredOn: ['expirou em {date}', 'expired on {date}', 'venció el {date}'],
    expired: ['Expirado', 'Expired', 'Vencido'],
    cancelTitle: ['Cancelar bônus?', 'Cancel bonus?', '¿Cancelar bono?'],
    cancelText: [
        'O saldo de bônus (<amount>{amount}</amount>) será retirado da conta, assim como o que voltar ao bônus de operações ainda abertas. Seu dinheiro real permanece. Esta ação não pode ser desfeita.',
        'The bonus balance (<amount>{amount}</amount>) will be removed from the account, along with whatever returns to the bonus from trades still open. Your real money stays. This cannot be undone.',
        'El saldo de bono (<amount>{amount}</amount>) se retirará de la cuenta, igual que lo que vuelva al bono de operaciones aún abiertas. Tu dinero real permanece. Esta acción no se puede deshacer.',
    ],
    keep: ['Manter bônus', 'Keep bonus', 'Mantener bono'],
    canceling: ['Cancelando…', 'Canceling…', 'Cancelando…'],
});
const t = translator(MESSAGES);

const GRANT_STATUS: Record<BonusGrant['status'], { label: string; tone: string }> = {
    active: labelled(() => t('active'), { tone: 'bg-accent/10 text-accent' }),
    completed: labelled(() => t('completed'), { tone: 'bg-up-soft text-up' }),
    canceled: labelled(() => t('canceled'), { tone: 'bg-ink-800 text-text-3' }),
    exhausted: labelled(() => t('exhausted'), { tone: 'bg-ink-800 text-text-3' }),
    reversed: labelled(() => t('reversed'), { tone: 'bg-down-soft text-down' }),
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
                {t('promoCode')} {coupon.personal && <span className="font-semibold text-accent">{t('exclusive')}</span>}
                {coupon.reserved && <span className="ml-1 font-semibold text-demo">{t('pixWaiting')}</span>}
            </div>
            <div className="mt-0.5 text-[15px] leading-snug font-bold">{coupon.title}</div>
            <div className="mt-3 text-[11px] text-text-3">{coupon.ends_at ? t('until', { date: formatDate(coupon.ends_at) }) : t('noEnd')}</div>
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
                title: t('code', { code: coupon.code }),
                detail: t('copyManually'),
            });
        }
    };

    return (
        <PanelDetail label={coupon.title} onClose={onClose}>
            <header className="relative overflow-hidden bg-[radial-gradient(120%_140%_at_100%_0%,color-mix(in_srgb,var(--color-accent)_38%,transparent),transparent_60%),linear-gradient(135deg,#1d2410,var(--color-ink-900))] px-5 pt-5 pb-5">
                <Gift size={96} strokeWidth={1.25} className="pointer-events-none absolute top-6 -right-4 rotate-12 text-accent/15" aria-hidden="true" />
                <button type="button" aria-label={t('close')} className="absolute top-3 right-3 grid size-8 place-items-center rounded-lg bg-black/30 text-text-1 hover:bg-black/50" onClick={onClose}>
                    <X size={17} aria-hidden="true" />
                </button>
                <h3 className="relative max-w-[80%] text-[19px] leading-tight font-bold">{coupon.title}</h3>
                <p className="relative mt-1.5 max-w-[85%] text-[13px] leading-relaxed text-text-1/90">
                    {t('offer', { percent, max: formatCents(coupon.max_bonus_cents), min: formatCents(coupon.min_deposit_cents) })}
                </p>

                <div className="relative mt-4 grid gap-2.5 min-[420px]:grid-cols-2">
                    <button
                        type="button"
                        className="flex h-11 items-center justify-center gap-2 rounded-lg border border-dashed border-text-3/70 bg-black/30 px-3 font-mono text-[13px] font-bold tracking-wide hover:border-text-1"
                        onClick={() => void copy()}
                        aria-label={t('copyCode', { code: coupon.code })}
                    >
                        <span className="truncate">{coupon.code}</span>
                        {copied ? <Check size={15} className="shrink-0 text-up" aria-hidden="true" /> : <Copy size={15} className="shrink-0 text-text-2" aria-hidden="true" />}
                    </button>
                    <button type="button" className="btn btn-primary h-11" disabled={coupon.reserved} onClick={() => openDeposit(coupon.code)}>
                        {t('deposit')}
                    </button>
                </div>
                <p className="relative mt-2.5 text-[11.5px] text-text-2">
                    {coupon.ends_at ? (
                        <>
                            {t('until', { date: formatDate(coupon.ends_at) })} · {daysLeft(coupon.ends_at) <= 1 ? t('endsIn', { time: formatTimeLeft(new Date(coupon.ends_at).getTime() - Date.now()) }) : t('daysLeft', { count: daysLeft(coupon.ends_at) })}
                        </>
                    ) : (
                        t('noEnd')
                    )}
                    {coupon.reserved && <span className="block text-demo">{t('reserved')}</span>}
                </p>
            </header>

            <div className="grid grid-cols-2 border-b border-ink-800 px-5" role="tablist" aria-label={t('details')}>
                {(
                    [
                        ['how', t('how')],
                        ['info', t('info')],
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
                    <h4 className="text-[15px] font-semibold">{t('howTitle')}</h4>
                    <ol className="mt-4 flex flex-col gap-4">
                        {[
                            [t('step1'), t('step1Text', { amount: formatCents(coupon.min_deposit_cents) })],
                            [t('step2'), t('step2Text')],
                            [t('step3'), t('step3Text', { rollover })],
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
                        <h4 className="text-[14px] font-semibold text-text-1">{t('expiry')}</h4>
                        <p className="mt-1">{coupon.ends_at ? t('expiresAt', { date: formatDateTime(coupon.ends_at) }) : t('neverExpires')}</p>
                    </div>
                    <div>
                        <h4 className="text-[14px] font-semibold text-text-1">{t('readMore')}</h4>
                        <ul className="mt-1 flex list-disc flex-col gap-1.5 pl-4">
                            <li>
                                {t('rule1', { percent, max: formatCents(coupon.max_bonus_cents), min: formatCents(coupon.min_deposit_cents) })}
                            </li>
                            <li>{t('rule2', { rollover })}</li>
                            <li>{t('rule3')}</li>
                            <li>{t('rule4')}</li>
                            <li>{t('rule5')}</li>
                            <li>{t('rule6')}</li>
                            <li>{t('rule7')}</li>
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
                    <span className="block text-[10px] tracking-wide text-text-3 uppercase">{t('bonusBalance')}</span>
                    <span className="block text-[14px] font-semibold text-accent">{formatCents(grant.balance_cents)}</span>
                </span>
            </div>
            <div className="mt-3">
                <Bar value={grant.turnover_cents} total={grant.required_turnover_cents} label={t('volume')} />
                <div className="numeric mt-1 flex justify-between text-[11px] text-text-3">
                    <span>{t('traded', { amount: formatCents(grant.turnover_cents) })}</span>
                    <span>{t('target', { amount: formatCents(grant.required_turnover_cents) })}</span>
                </div>
            </div>
            {grant.has_open_trades && <p className="mt-2 text-[11px] text-text-3">{t('openTrades')}</p>}
            <button type="button" className="mt-2 text-[11.5px] font-semibold text-down hover:underline" onClick={onCancel}>
                {t('cancelBonus')}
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
                        {grant.code} · {t('usedOn', { date: formatDate(grant.activated_at) })}
                    </div>
                </div>
                <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${status.tone}`}>{status.label}</span>
            </div>
            <dl className="numeric mt-2 grid grid-cols-3 gap-2 text-[11px]">
                <div>
                    <dt className="text-text-3">{t('depositLabel')}</dt>
                    <dd className="font-semibold">{formatCents(grant.deposit_cents)}</dd>
                </div>
                <div>
                    <dt className="text-text-3">{t('bonus')}</dt>
                    <dd className="font-semibold text-accent">+{formatCents(grant.bonus_cents)}</dd>
                </div>
                <div>
                    <dt className="text-text-3">{t('released')}</dt>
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
                title: t('bonusCanceled'),
                detail: t('bonusCanceledText'),
            });
            setCanceling(null);
            void load();
            void refreshWallet().catch(() => undefined);
        } catch (exception) {
            push({
                tone: 'down',
                title: exception instanceof ApiError ? exception.message : t('cancelFailed'),
            });
        } finally {
            setSending(false);
        }
    };

    const historyCount = (overview?.history.length ?? 0) + (overview?.expired.length ?? 0);

    return (
        <PanelShell
            title={t('title')}
            toolbar={
                <PanelTabs
                    label={t('promotions')}
                    value={tab}
                    onChange={setTab}
                    options={[
                        { value: 'available', label: t('available') },
                        { value: 'history', label: t('history') },
                    ]}
                />
            }
        >
            {failed ? (
                <PanelMessage title={t('loadFailed')}>{t('checkConnection')}</PanelMessage>
            ) : overview === null ? (
                <PanelSkeleton rows={4} />
            ) : tab === 'available' ? (
                <div className="flex flex-col gap-2.5 p-3">
                    {overview.coupons.length === 0 ? (
                        overview.active.length === 0 && <PanelMessage icon={<Gift size={20} aria-hidden="true" />} title={t('none')} />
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
                            <h3 className="px-0.5 text-[11px] font-bold tracking-wide text-text-3 uppercase">{t('inProgress')}</h3>
                            {overview.active.map((grant) => (
                                <ActiveBonus key={grant.id} grant={grant} onCancel={() => setCanceling(grant)} />
                            ))}
                            <p className="px-0.5 text-[11px] text-text-3">
                                {rich(t('freeReal', { amount: formatCents(overview.real_available_cents) }), { amount: (chunk) => <span className="numeric font-semibold text-text-1">{chunk}</span> })}
                            </p>
                        </section>
                    )}
                </div>
            ) : historyCount === 0 ? (
                <PanelMessage icon={<TicketPercent size={20} aria-hidden="true" />} title={t('noneUsed')}>
                    {t('noneUsedHint')}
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
                                    {coupon.code} · {t('expiredOn', { date: coupon.ends_at ? formatDate(coupon.ends_at) : '—' })}
                                </div>
                            </div>
                            <span className="shrink-0 rounded-md bg-ink-800 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-text-3 uppercase">{t('expired')}</span>
                        </li>
                    ))}
                </ul>
            )}

            {opened && overview && <CouponDetail key={opened.code} coupon={opened} rollover={overview.rollover_multiplier} onClose={closeDetail} />}

            <Modal open={canceling !== null} title={t('cancelTitle')} onClose={() => setCanceling(null)}>
                <p className="text-[13px] leading-relaxed text-text-2">
                    {rich(t('cancelText', { amount: formatCents(canceling?.balance_cents ?? 0) }), { amount: (chunk) => <span className="numeric font-semibold text-text-1">{chunk}</span> })}
                </p>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCanceling(null)}>
                        {t('keep')}
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" disabled={sending} onClick={() => void cancel()}>
                        {sending ? t('canceling') : t('cancelBonus')}
                    </button>
                </div>
            </Modal>
        </PanelShell>
    );
}
