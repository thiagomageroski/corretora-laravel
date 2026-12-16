import { router } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, ChevronRight, Clock3, Copy, Gift, QrCode, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { PanelHeader } from '@/components/ui';
import { ApiError, api, newIdempotencyKey } from '@/lib/api';
import { isValidCpf, maskCpf } from '@/lib/cpf';
import { formatPhone, phoneDigits } from '@/lib/phone';
import { formatCents, formatCountdown } from '@/lib/format';
import { maskAmount, parseCents, typedAmount } from '@/lib/money';
import type { Deposit, RealAccountState } from '@/lib/types';
import { useToasts } from '@/stores/toasts';
import { CouponField, useCoupon } from './CouponField';
import { useWallet } from '@/stores/wallet';
import { rich, defineMessages, translator } from '@/lib/i18n';

/** Quick amounts, shown when inside the deposit limits. */
const MESSAGES = defineMessages({
    unavailable: ['Conta real indisponível no momento. Fale com o suporte.', 'Real account unavailable right now. Contact support.', 'Cuenta real no disponible en este momento. Habla con soporte.'],
    frozen: ['Sua conta real está bloqueada. Fale com o suporte.', 'Your real account is blocked. Contact support.', 'Tu cuenta real está bloqueada. Habla con soporte.'],
    suspended: ['Depósitos suspensos no momento. Saques continuam disponíveis.', 'Deposits are paused right now. Withdrawals remain available.', 'Depósitos suspendidos por ahora. Los retiros siguen disponibles.'],
    notConfigured: ['Pagamentos ainda não configurados no servidor.', 'Payments are not configured on the server yet.', 'Pagos aún no configurados en el servidor.'],
    minimum: ['Mínimo de {amount}.', 'Minimum of {amount}.', 'Mínimo de {amount}.'],
    maximum: ['Máximo de {amount}.', 'Maximum of {amount}.', 'Máximo de {amount}.'],
    confirmed: ['Depósito de {amount} confirmado', 'Deposit of {amount} confirmed', 'Depósito de {amount} confirmado'],
    available: ['O valor já está disponível na conta real.', 'The amount is now available on your real account.', 'El monto ya está disponible en la cuenta real.'],
    chargeFailed: ['Não foi possível gerar a cobrança.', 'Could not create the charge.', 'No se pudo generar el cobro.'],
    copyFailed: ['Não foi possível copiar. Selecione o código e copie manualmente.', 'Could not copy. Select the code and copy it manually.', 'No se pudo copiar. Selecciona el código y cópialo manualmente.'],
    method: ['PIX (apenas seu CPF)', 'PIX (your CPF only)', 'PIX (solo tu CPF)'],
    methodHint: ['Instantâneo · mín. {amount}', 'Instant · min. {amount}', 'Instantáneo · mín. {amount}'],
    pay: ['Pague <amount>{amount}</amount> pelo app do seu banco', 'Pay <amount>{amount}</amount> in your banking app', 'Paga <amount>{amount}</amount> en la app de tu banco'],
    qr: ['QR Code PIX', 'PIX QR Code', 'Código QR PIX'],
    waiting: ['Aguardando o pagamento', 'Waiting for payment', 'Esperando el pago'],
    expiresIn: [' · expira em {time}', ' · expires in {time}', ' · vence en {time}'],
    bonus: ['+ {amount} de bônus ({coupon}) ao confirmar o pagamento', '+ {amount} bonus ({coupon}) once the payment is confirmed', '+ {amount} de bono ({coupon}) al confirmar el pago'],
    copyPaste: ['PIX copia e cola', 'PIX copy and paste', 'PIX copia y pega'],
    copied: ['Copiado', 'Copied', 'Copiado'],
    copy: ['Copiar', 'Copy', 'Copiar'],
    step1: ['Abra o app do seu banco e escolha pagar com PIX (QR Code ou copia e cola).', 'Open your banking app and choose to pay with PIX (QR Code or copy and paste).', 'Abre la app de tu banco y elige pagar con PIX (código QR o copia y pega).'],
    step2: ['Confira o valor e pague usando uma conta no seu próprio CPF.', 'Check the amount and pay from an account under your own CPF.', 'Revisa el monto y paga desde una cuenta a tu propio CPF.'],
    step3: ['Pronto: o saldo entra na sua conta real assim que o banco confirma, normalmente em segundos.', 'Done: the balance reaches your real account as soon as the bank confirms, usually within seconds.', 'Listo: el saldo entra en tu cuenta real en cuanto el banco confirma, normalmente en segundos.'],
    noAnswer: ['Sem resposta agora. Tente de novo em instantes.', 'No answer right now. Try again in a moment.', 'Sin respuesta ahora. Inténtalo de nuevo en unos instantes.'],
    paid: ['Já paguei, verificar', 'I paid, check', 'Ya pagué, verificar'],
    newDeposit: ['Novo depósito', 'New deposit', 'Nuevo depósito'],
    recommended: ['Recomendado', 'Recommended', 'Recomendado'],
    fast: ['Crédito em segundos', 'Credit in seconds', 'Crédito en segundos'],
    noFee: ['Sem taxa', 'No fee', 'Sin comisión'],
    always: ['24 horas, todo dia', '24 hours, every day', '24 horas, todos los días'],
    lastExpired: ['A última cobrança não está mais disponível para pagamento.', 'The last charge is no longer available for payment.', 'El último cobro ya no está disponible para pago.'],
    methods: ['Métodos de pagamento', 'Payment methods', 'Métodos de pago'],
    amount: ['Valor do depósito', 'Deposit amount', 'Monto del depósito'],
    quickAmounts: ['Valores rápidos', 'Quick amounts', 'Montos rápidos'],
    payerCpf: ['CPF do titular (quem vai pagar)', 'Holder’s CPF (who will pay)', 'CPF del titular (quien va a pagar)'],
    invalidCpf: ['CPF inválido. Confira os números.', 'Invalid CPF. Check the numbers.', 'CPF inválido. Revisa los números.'],
    cpfLinked: ['Este CPF fica vinculado à sua conta. O PIX precisa sair de uma conta bancária nele.', 'This CPF becomes linked to your account. The PIX must come from a bank account under it.', 'Este CPF queda vinculado a tu cuenta. El PIX debe salir de una cuenta bancaria a su nombre.'],
    cpfSame: ['O PIX precisa sair de uma conta bancária no seu CPF, o mesmo da sua conta real.', 'The PIX must come from a bank account under your CPF, the same as your real account.', 'El PIX debe salir de una cuenta bancaria a tu CPF, el mismo de tu cuenta real.'],
    phone: ['Celular', 'Mobile phone', 'Celular'],
    phoneHint: ['Exigido pelo PIX. Fica salvo nos seus dados pessoais.', 'Required by PIX. It is saved in your personal data.', 'Exigido por PIX. Queda guardado en tus datos personales.'],
    terms: [
        'Tenho mais de 18 anos, li e aceito os termos de depósito, entendo que opções binárias têm alto risco e confirmo que o pagamento será feito de uma conta no meu CPF.',
        'I am over 18, I have read and accept the deposit terms, I understand that binary options carry high risk and I confirm the payment will come from an account under my CPF.',
        'Soy mayor de 18 años, leí y acepto los términos de depósito, entiendo que las opciones binarias tienen alto riesgo y confirmo que el pago se hará desde una cuenta a mi CPF.',
    ],
    readTerms: ['Ler os termos de depósito', 'Read the deposit terms', 'Leer los términos de depósito'],
    generating: ['Gerando QR Code…', 'Generating QR Code…', 'Generando código QR…'],
    generate: ['Gerar QR Code de {amount}', 'Generate QR Code for {amount}', 'Generar código QR de {amount}'],
    payWithPix: ['Pagar com PIX', 'Pay with PIX', 'Pagar con PIX'],
    deposit: ['Depositar', 'Deposit', 'Depositar'],
});
const t = translator(MESSAGES);

const QUICK_AMOUNTS = [5_000, 10_000, 20_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];
const POLL_MS = 5_000;
const DEFAULT_EXPIRY_MINUTES = 30;

type Step = 'method' | 'details';

/**
 * Why a deposit cannot be made now, or null when it can.
 */
export function depositBlockedReason(realAccount: RealAccountState | null): string | null {
    if (!realAccount?.wallet) return t('unavailable');
    if (realAccount.status === 'frozen') return t('frozen');
    if (!realAccount.enabled) return t('suspended');
    if (!realAccount.payments_configured) return t('notConfigured');

    return null;
}

/** The PIX mark, drawn here so it needs no image. */
export function PixMark({ size = 28 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
            <g fill="#32bcad">
                <path d="M24.3 23.7a3.9 3.9 0 0 1-2.8-1.2l-4-4a.8.8 0 0 0-1 0l-4.1 4.1a3.9 3.9 0 0 1-2.8 1.1h-.8l5.2 5.2a4.1 4.1 0 0 0 5.8 0l5.2-5.2h-.7Z" />
                <path d="M9.6 8.3a3.9 3.9 0 0 1 2.8 1.1l4.1 4.1a.7.7 0 0 0 1 0l4-4a3.9 3.9 0 0 1 2.8-1.2h.5l-5.2-5.2a4.1 4.1 0 0 0-5.8 0L8.6 8.3h1Z" />
                <path d="m28.8 13.1-3.1-3.2h-1.4a2.8 2.8 0 0 0-2 .9l-4 4a1.9 1.9 0 0 1-2.8 0l-4.1-4.1a2.8 2.8 0 0 0-2-.8H7.7l-3.2 3.2a4.1 4.1 0 0 0 0 5.8l3.2 3.2h1.7a2.8 2.8 0 0 0 2-.8l4.1-4.1a2 2 0 0 1 2.8 0l4 4a2.8 2.8 0 0 0 2 .9h1.4l3.1-3.2a4.1 4.1 0 0 0 0-5.8Z" />
            </g>
        </svg>
    );
}

/**
 * PIX deposit in steps, as brokers lay it out: choose the method, set the
 * amount and confirm the payer's CPF and the terms, then pay the QR code.
 * The balance changes only after the server has confirmed the payment.
 */
export function DepositPanel({
    limits,
    initial,
    disabledReason,
    embedded = false,
    expiryMinutes = DEFAULT_EXPIRY_MINUTES,
    initialCoupon = null,
    askPhone = false,
    firstDeposit = false,
}: {
    limits: { min: number; max: number };
    initial: Deposit | null;
    disabledReason: string | null;
    embedded?: boolean;
    expiryMinutes?: number;
    /** A coupon chosen in the promotions panel, applied as the form opens. */
    initialCoupon?: string | null;
    /** No phone on file yet: the PIX provider requires one, so the form asks for it. */
    askPhone?: boolean;
    /** No CPF tied to the account yet: the one typed here becomes the holder's. */
    firstDeposit?: boolean;
}) {
    const push = useToasts((state) => state.push);
    const refreshWallet = useWallet((state) => state.refresh);
    const [step, setStep] = useState<Step>(initialCoupon && disabledReason === null ? 'details' : 'method');
    const [amount, setAmount] = useState(() => typedAmount(Math.max(limits.min, 10_000)));
    const [cpf, setCpf] = useState('');
    const [phone, setPhone] = useState('');
    const [phoneError, setPhoneError] = useState<string | null>(null);
    const [accepted, setAccepted] = useState(false);
    const [deposit, setDeposit] = useState<Deposit | null>(initial);
    const [error, setError] = useState<string | null>(null);
    const [cpfError, setCpfError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [now, setNow] = useState(() => Date.now());
    const [copied, setCopied] = useState(false);
    const coupon = useCoupon(initialCoupon);

    const amountCents = parseCents(amount);
    const amountError = amountCents < limits.min ? t('minimum', { amount: formatCents(limits.min) }) : amountCents > limits.max ? t('maximum', { amount: formatCents(limits.max) }) : null;
    const cpfComplete = cpf.replace(/\D/g, '').length === 11;
    const cpfInvalid = cpfComplete && !isValidCpf(cpf);
    const phoneComplete = !askPhone || phoneDigits(phone).length >= 10;
    const quickAmounts = QUICK_AMOUNTS.filter((cents) => cents >= limits.min && cents <= limits.max);

    const check = useCallback(
        async (id: string, askProvider = false) => {
            const { data } = await api<{ data: Deposit }>(`/deposits/${id}${askProvider ? '?check=1' : ''}`);
            setDeposit((current) => (current?.id === id ? { ...data, pix_qr_svg: data.pix_qr_svg ?? current.pix_qr_svg } : current));

            if (data.status === 'completed') {
                push({ tone: 'up', title: t('confirmed', { amount: formatCents(data.amount_cents) }), detail: t('available') });
                await refreshWallet();
                router.reload({ only: ['entries', 'deposits', 'wallet', 'realAccount', 'activeWallet', 'couponsWaiting'] });
            }

            return data;
        },
        [push, refreshWallet],
    );

    useEffect(() => {
        if (deposit?.status !== 'pending') return;

        const poll = window.setInterval(() => void check(deposit.id).catch(() => undefined), POLL_MS);
        const clock = window.setInterval(() => setNow(Date.now()), 1000);

        return () => {
            window.clearInterval(poll);
            window.clearInterval(clock);
        };
    }, [deposit?.id, deposit?.status, check]);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setSubmitting(true);
        setError(null);
        setCpfError(null);
        setPhoneError(null);

        try {
            const { data } = await api<{ data: Deposit }>('/deposits', {
                method: 'POST',
                body: { amount_cents: amountCents, cpf, phone: askPhone ? phone : null, accept_terms: accepted, idempotency_key: newIdempotencyKey(), coupon: coupon.applied?.code ?? null },
            });
            setDeposit(data);
            router.reload({ only: ['deposits', 'couponsWaiting'] });
        } catch (exception) {
            if (exception instanceof ApiError && (exception.errors?.cpf || exception.errors?.phone)) {
                setCpfError(exception.errors.cpf?.[0] ?? null);
                setPhoneError(exception.errors.phone?.[0] ?? null);
            } else {
                setError(exception instanceof ApiError ? exception.message : t('chargeFailed'));
            }
        } finally {
            setSubmitting(false);
        }
    };

    const copy = async () => {
        if (!deposit?.pix_code) return;

        try {
            await navigator.clipboard.writeText(deposit.pix_code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setError(t('copyFailed'));
        }
    };

    const remaining = deposit?.expires_at ? new Date(deposit.expires_at).getTime() - now : null;
    const showingCharge = deposit !== null && deposit.status === 'pending' && deposit.pix_code !== null && (remaining === null || remaining > 0);
    const methodHeader = (
        <div className="flex items-center gap-3">
            <PixMark size={30} />
            <div>
                <div className="text-[14px] font-bold">{t('method')}</div>
                <div className="text-xs text-text-3">{t('methodHint', { amount: formatCents(limits.min) })}</div>
            </div>
        </div>
    );

    let content: ReactNode;

    if (showingCharge) {
        content = (
            <div className="flex flex-col gap-4">
                {methodHeader}
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-ink-800 bg-ink-950/60 p-4 text-center">
                    <div className="text-[13px] text-text-2">
                        {rich(t('pay', { amount: formatCents(deposit.amount_cents) }), { amount: (chunk) => <span className="numeric text-[15px] font-semibold text-text-1">{chunk}</span> })}
                    </div>
                    {deposit.pix_qr_svg && <div className="rounded-xl bg-white p-3 [&_svg]:size-48" aria-label={t('qr')} role="img" dangerouslySetInnerHTML={{ __html: deposit.pix_qr_svg }} />}
                    <p className="flex items-center gap-2 text-xs text-text-3" aria-live="polite">
                        <RefreshCw size={13} className="animate-spin [animation-duration:2.5s]" aria-hidden="true" />
                        {t('waiting')}
                        {remaining !== null ? t('expiresIn', { time: formatCountdown(remaining) }) : ''}
                    </p>
                    {(deposit.bonus_cents ?? 0) > 0 && (
                        <p className="flex items-center gap-1.5 rounded-lg bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">
                            <Gift size={13} aria-hidden="true" />
                            {t('bonus', { amount: formatCents(deposit.bonus_cents ?? 0), coupon: deposit.coupon ?? '' })}
                        </p>
                    )}
                </div>
                <div>
                    <label className="label" htmlFor="pix-code">
                        {t('copyPaste')}
                    </label>
                    <div className="mt-1.5 flex gap-1.5">
                        <input id="pix-code" readOnly className="field numeric min-w-0 flex-1 text-xs" value={deposit.pix_code ?? ''} onFocus={(event) => event.target.select()} />
                        <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={() => void copy()}>
                            {copied ? <CheckCircle2 size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                            {copied ? t('copied') : t('copy')}
                        </button>
                    </div>
                </div>
                <ol className="flex flex-col gap-2 text-xs text-text-2">
                    {[
                        t('step1'),
                        t('step2'),
                        t('step3'),
                    ].map((text, index) => (
                        <li key={text} className="flex gap-2.5">
                            <span className="numeric grid size-5 shrink-0 place-items-center rounded-full bg-accent/15 text-[10px] font-bold text-accent">{index + 1}</span>
                            {text}
                        </li>
                    ))}
                </ol>
                {error && (
                    <p className="rounded-xl border border-down/40 bg-down-soft p-3 text-xs text-text-1" role="alert">
                        {error}
                    </p>
                )}
                <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-ghost btn-sm flex-1" onClick={() => void check(deposit.id, true).catch(() => setError(t('noAnswer')))}>
                        {t('paid')}
                    </button>
                    <button
                        type="button"
                        className="btn btn-ghost btn-sm flex-1"
                        onClick={() => {
                            setDeposit(null);
                            setStep('details');
                        }}
                    >
                        {t('newDeposit')}
                    </button>
                </div>
            </div>
        );
    } else if (step === 'method') {
        content = (
            <div className="flex flex-col gap-3">
                {disabledReason && <p className="rounded-xl border border-ink-700 bg-ink-850 p-3 text-xs leading-relaxed text-text-2">{disabledReason}</p>}
                <span className="text-[11px] font-bold tracking-wide text-text-3 uppercase">{t('recommended')}</span>
                <button
                    type="button"
                    disabled={disabledReason !== null}
                    onClick={() => setStep('details')}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-ink-700 bg-ink-850/70 p-4 text-left transition-colors hover:border-accent/50 hover:bg-ink-800 disabled:pointer-events-none disabled:opacity-50"
                >
                    {methodHeader}
                    <ChevronRight size={18} className="text-text-3 transition-transform group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden="true" />
                </button>
                <ul className="grid grid-cols-3 gap-2 text-center text-[11px] text-text-3">
                    <li className="rounded-xl border border-ink-800 px-2 py-2.5">
                        <Zap size={15} className="mx-auto mb-1 text-accent" aria-hidden="true" />
                        {t('fast')}
                    </li>
                    <li className="rounded-xl border border-ink-800 px-2 py-2.5">
                        <ShieldCheck size={15} className="mx-auto mb-1 text-accent" aria-hidden="true" />
                        {t('noFee')}
                    </li>
                    <li className="rounded-xl border border-ink-800 px-2 py-2.5">
                        <Clock3 size={15} className="mx-auto mb-1 text-accent" aria-hidden="true" />
                        {t('always')}
                    </li>
                </ul>
                {deposit && deposit.status !== 'pending' && deposit.status !== 'completed' && <p className="text-xs text-text-3">{t('lastExpired')}</p>}
            </div>
        );
    } else {
        content = (
            <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
                <button type="button" className="-mb-1 inline-flex w-fit items-center gap-1 text-xs font-semibold text-text-3 hover:text-text-1" onClick={() => setStep('method')}>
                    <ArrowLeft size={14} aria-hidden="true" />
                    {t('methods')}
                </button>
                {methodHeader}

                <div>
                    <label className="label" htmlFor="deposit-amount">
                        {t('amount')}
                    </label>
                    <div className="relative mt-1.5">
                        <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[17px] font-semibold text-text-2">R$</span>
                        <input
                            id="deposit-amount"
                            className="field numeric !h-14 !pl-12 !text-[22px] font-semibold"
                            inputMode="numeric"
                            placeholder="0,00"
                            autoComplete="off"
                            value={amount}
                            aria-invalid={amountError !== null}
                            onChange={(event) => setAmount(maskAmount(event.target.value, amount))}
                        />
                    </div>
                    {amountError && <p className="mt-1.5 text-xs text-down">{amountError}</p>}
                    <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label={t('quickAmounts')}>
                        {quickAmounts.map((cents) => (
                            <button
                                key={cents}
                                type="button"
                                aria-pressed={amountCents === cents}
                                onClick={() => setAmount(typedAmount(cents))}
                                className={`numeric h-9 rounded-xl border text-[12px] font-semibold transition-colors ${amountCents === cents ? 'border-accent bg-accent/10 text-accent' : 'border-ink-700 text-text-2 hover:border-ink-600 hover:text-text-1'}`}
                            >
                                {formatCents(cents).replace(',00', '')}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label className="label" htmlFor="deposit-cpf">
                        {t('payerCpf')}
                    </label>
                    <input
                        id="deposit-cpf"
                        className="field numeric mt-1.5"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="000.000.000-00"
                        value={cpf}
                        aria-invalid={cpfInvalid || cpfError !== null ? true : undefined}
                        onChange={(event) => {
                            setCpf(maskCpf(event.target.value));
                            setCpfError(null);
                        }}
                    />
                    {cpfError || cpfInvalid ? (
                        <p className="mt-1.5 text-xs text-down" role="alert">
                            {cpfError ?? t('invalidCpf')}
                        </p>
                    ) : (
                        <p className="mt-1.5 text-xs text-text-3">
                            {firstDeposit ? t('cpfLinked') : t('cpfSame')}
                        </p>
                    )}
                </div>

                {askPhone && (
                    <div>
                        <label className="label" htmlFor="deposit-phone">
                            {t('phone')}
                        </label>
                        <input
                            id="deposit-phone"
                            className="field numeric mt-1.5"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            placeholder="(11) 99999-9999"
                            value={phone}
                            aria-invalid={phoneError !== null ? true : undefined}
                            onChange={(event) => {
                                setPhone(formatPhone(event.target.value));
                                setPhoneError(null);
                            }}
                        />
                        {phoneError ? (
                            <p className="mt-1.5 text-xs text-down" role="alert">
                                {phoneError}
                            </p>
                        ) : (
                            <p className="mt-1.5 text-xs text-text-3">{t('phoneHint')}</p>
                        )}
                    </div>
                )}

                <CouponField coupon={coupon} amountCents={amountCents} />

                <div className="rounded-2xl border border-ink-800 p-3.5">
                    <label className="flex items-start gap-2.5 text-xs leading-relaxed text-text-2">
                        <input type="checkbox" className="mt-0.5 accent-[var(--color-accent)]" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
                        <span>{t('terms')}</span>
                    </label>
                    <a href="/termos#depositos" target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                        {t('readTerms')}
                        <ChevronRight size={14} aria-hidden="true" />
                    </a>
                </div>

                {error && (
                    <p className="rounded-xl border border-down/40 bg-down-soft p-3 text-xs text-text-1" role="alert">
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    className="btn btn-primary h-12 text-[15px]"
                    disabled={submitting || amountError !== null || !cpfComplete || cpfInvalid || !phoneComplete || !accepted || disabledReason !== null || (coupon.applied !== null && amountCents < coupon.applied.min_deposit_cents)}
                >
                    <QrCode size={17} aria-hidden="true" />
                    {submitting ? t('generating') : t('generate', { amount: amountError ? 'PIX' : formatCents(amountCents) })}
                </button>
            </form>
        );
    }

    const body = <div className={embedded ? '' : 'p-4 sm:p-5'}>{content}</div>;

    if (embedded) {
        return body;
    }

    return (
        <section className="panel overflow-hidden">
            <PanelHeader title={showingCharge ? t('payWithPix') : t('deposit')} />
            {body}
        </section>
    );
}
