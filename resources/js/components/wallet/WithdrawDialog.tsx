import { router, usePage } from '@inertiajs/react';
import { ArrowUpFromLine, Check, CheckCircle2, Clock3, IdCard, Info, KeyRound, Lock, Mail, ReceiptText, ShieldCheck, Shuffle, Smartphone, Wallet, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Money } from '@/components/ui';
import { ApiError, api, newIdempotencyKey } from '@/lib/api';
import { isValidCpf, maskCpf } from '@/lib/cpf';
import { formatCents, formatDateTime } from '@/lib/format';
import { maskAmount, parseCents } from '@/lib/money';
import { formatPhone, phoneDigits } from '@/lib/phone';
import type { PromotionsOverview, RealAccountState, SavedPixKey, SharedProps, Withdrawal } from '@/lib/types';
import { useToasts } from '@/stores/toasts';
import { useWallet } from '@/stores/wallet';
import { PixMark } from './DepositPanel';
import { WITHDRAWAL_STATUS } from './paymentStatus';
import { WalletDialog } from './WalletDialog';
import { defineMessages, rich, translator } from '@/lib/i18n';

/** Random PIX keys are UUIDs: 32 hex digits grouped 8-4-4-4-12. */
function maskRandomKey(value: string): string {
    const hex = value
        .toLowerCase()
        .replace(/[^0-9a-f]/g, '')
        .slice(0, 32);
    const groups = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)];

    return groups.filter(Boolean).join('-');
}

type KeyType = {
    value: string;
    label: string;
    icon: LucideIcon;
    placeholder: string;
    /** Characters the field takes; the mask keeps the key itself shorter (a pasted "+55 (11) 99999-9999" still fits). */
    maxLength: number;
    inputMode: 'numeric' | 'tel' | 'email' | 'text';
    /** Shapes what is typed: digits only for CPF and phone, no spaces in an e-mail. */
    mask: (value: string) => string;
    /** Whether the key is whole, so the button only unlocks for a key that can be sent. */
    complete: (value: string) => boolean;
};

const MESSAGES = defineMessages({
    phone: ['Celular', 'Mobile', 'Celular'],
    random: ['Aleatória', 'Random', 'Aleatoria'],
    frozen: ['Sua conta real está bloqueada para saques. Fale com o suporte.', 'Your real account is blocked for withdrawals. Contact support.', 'Tu cuenta real está bloqueada para retiros. Habla con soporte.'],
    unavailable: ['Saques indisponíveis no momento. Tente de novo em alguns minutos.', 'Withdrawals are unavailable right now. Try again in a few minutes.', 'Retiros no disponibles por ahora. Inténtalo de nuevo en unos minutos.'],
    minimum: ['O mínimo é {amount}.', 'The minimum is {amount}.', 'El mínimo es {amount}.'],
    bonusLocked: ['Parte do saldo está bloqueada pelo bônus.', 'Part of the balance is locked by the bonus.', 'Parte del saldo está bloqueada por el bono.'],
    overAvailable: ['Maior que o saldo disponível para saque.', 'More than the balance available to withdraw.', 'Mayor que el saldo disponible para retiro.'],
    maximum: ['O máximo por saque é {amount}.', 'The maximum per withdrawal is {amount}.', 'El máximo por retiro es {amount}.'],
    invalidCpf: ['CPF inválido. Confira os números.', 'Invalid CPF. Check the numbers.', 'CPF inválido. Revisa los números.'],
    requestFailed: ['Não foi possível solicitar o saque. Tente de novo.', 'Could not request the withdrawal. Try again.', 'No se pudo solicitar el retiro. Inténtalo de nuevo.'],
    canceled: ['Saque cancelado', 'Withdrawal canceled', 'Retiro cancelado'],
    backToBalance: ['O valor voltou para o saldo disponível.', 'The amount went back to your available balance.', 'El monto volvió a tu saldo disponible.'],
    cancelFailed: ['Não foi possível cancelar.', 'Could not cancel.', 'No se pudo cancelar.'],
    received: ['Pedido recebido', 'Request received', 'Solicitud recibida'],
    receivedText: ['O valor saiu do saldo disponível e ficou reservado.', 'The amount left your available balance and is reserved.', 'El monto salió del saldo disponible y quedó reservado.'],
    sending: ['Verificação e envio', 'Review and sending', 'Verificación y envío'],
    sendingText: ['Conferimos o pedido e enviamos o PIX para a sua chave.', 'We review the request and send the PIX to your key.', 'Revisamos la solicitud y enviamos el PIX a tu clave.'],
    done: ['Concluído', 'Completed', 'Completado'],
    doneText: ['Quando o banco confirma, o saque aparece como concluído.', 'Once the bank confirms, the withdrawal shows as completed.', 'Cuando el banco confirma, el retiro aparece como completado.'],
    requested: ['Saque solicitado', 'Withdrawal requested', 'Retiro solicitado'],
    to: ['Para {destination}', 'To {destination}', 'Para {destination}'],
    cancelHint: ['Enquanto estiver em análise, você pode cancelar e o valor volta na hora.', 'While it is under review, you can cancel and the amount comes back right away.', 'Mientras esté en revisión, puedes cancelar y el monto vuelve al instante.'],
    historyFailed: ['Não foi possível abrir o histórico.', 'Could not open the history.', 'No se pudo abrir el historial.'],
    history: ['Ver histórico', 'See history', 'Ver historial'],
    finish: ['Concluir', 'Done', 'Listo'],
    locked: [
        '<amount/> do seu saldo real (<balance/>) está preso ao bônus até você cumprir o rollover.',
        '<amount/> of your real balance (<balance/>) is tied to the bonus until you meet the rollover.',
        '<amount/> de tu saldo real (<balance/>) está ligado al bono hasta que cumplas el rollover.',
    ],
    inProgress: ['Saques em andamento', 'Withdrawals in progress', 'Retiros en curso'],
    canceling: ['Cancelando…', 'Canceling…', 'Cancelando…'],
    cancel: ['Cancelar', 'Cancel', 'Cancelar'],
    amount: ['Valor', 'Amount', 'Monto'],
    howMuch: ['Quanto você quer sacar?', 'How much do you want to withdraw?', '¿Cuánto quieres retirar?'],
    range: ['De {min} a {max} por saque.', 'From {min} to {max} per withdrawal.', 'De {min} a {max} por retiro.'],
    withdrawable: ['Disponível para saque', 'Available to withdraw', 'Disponible para retiro'],
    pixKey: ['Chave PIX', 'PIX key', 'Clave PIX'],
    destinationKey: ['Chave PIX de destino', 'Destination PIX key', 'Clave PIX de destino'],
    otherKey: ['ou use outra chave', 'or use another key', 'o usa otra clave'],
    keyType: ['Tipo de chave PIX', 'PIX key type', 'Tipo de clave PIX'],
    keyOfType: ['Chave PIX ({type})', 'PIX key ({type})', 'Clave PIX ({type})'],
    keyHint: ['A chave precisa estar registrada no seu CPF, o mesmo da conta real.', 'The key must be registered under your CPF, the same as the real account.', 'La clave debe estar registrada a tu CPF, el mismo de la cuenta real.'],
    summary: ['Resumo do saque', 'Withdrawal summary', 'Resumen del retiro'],
    youRequest: ['Você solicita', 'You request', 'Solicitas'],
    destination: ['Destino', 'Destination', 'Destino'],
    fee: ['Tarifa do PIX', 'PIX fee', 'Comisión del PIX'],
    feeUser: ['Descontada do valor recebido', 'Deducted from the amount received', 'Descontada del monto recibido'],
    feePlatform: ['Por conta da FastBroker', 'Paid by FastBroker', 'A cargo de FastBroker'],
    submitting: ['Enviando…', 'Sending…', 'Enviando…'],
    withdrawAmount: ['Sacar {amount}', 'Withdraw {amount}', 'Retirar {amount}'],
    request: ['Solicitar saque', 'Request withdrawal', 'Solicitar retiro'],
    withdraw: ['Sacar', 'Withdraw', 'Retirar'],
    title: ['Sacar via PIX', 'Withdraw via PIX', 'Retirar vía PIX'],
    subtitle: ['Para uma chave PIX no seu CPF', 'To a PIX key under your CPF', 'A una clave PIX a tu CPF'],
    footer: ['Saques só vão para chaves PIX no seu CPF. Transferência processada pela AmploPay.', 'Withdrawals only go to PIX keys under your CPF. Transfer processed by AmploPay.', 'Los retiros solo van a claves PIX a tu CPF. Transferencia procesada por AmploPay.'],
});
const t = translator(MESSAGES);

const KEY_TYPES: KeyType[] = [
    { value: 'cpf', label: 'CPF', icon: IdCard, placeholder: '000.000.000-00', maxLength: 14, inputMode: 'numeric', mask: maskCpf, complete: (value) => isValidCpf(value) },
    { value: 'email', label: 'E-mail', icon: Mail, placeholder: 'voce@exemplo.com', maxLength: 77, inputMode: 'email', mask: (value) => value.replace(/\s/g, ''), complete: (value) => /^[^@]+@[^@]+\.[^@]+$/.test(value) },
    {
        value: 'phone',
        get label() {
            return t('phone');
        },
        icon: Smartphone,
        placeholder: '(11) 99999-9999',
        maxLength: 19,
        inputMode: 'tel',
        mask: formatPhone,
        complete: (value) => phoneDigits(value).length >= 10,
    },
    {
        value: 'random',
        get label() {
            return t('random');
        },
        icon: Shuffle,
        placeholder: '00000000-0000-0000-0000-000000000000',
        maxLength: 36,
        inputMode: 'text',
        mask: maskRandomKey,
        complete: (value) => value.length === 36,
    },
];

const IN_PROGRESS: Withdrawal['status'][] = ['requested', 'sending', 'processing'];

type Errors = Partial<Record<'amount_cents' | 'pix_key_type' | 'pix_key', string>>;

function keyTypeOf(value: string): KeyType {
    return KEY_TYPES.find((type) => type.value === value) ?? KEY_TYPES[0];
}

/** Why the real account cannot send money out right now, if it cannot. */
function withdrawBlockedReason(realAccount: RealAccountState): string | null {
    if (realAccount.status === 'frozen') return t('frozen');
    if (!realAccount.payments_configured || !realAccount.webhook_ready) return t('unavailable');

    return null;
}

/** A numbered step whose number turns into a check once the step is filled in. */
function Step({ number, done, title, children }: { number: number; done: boolean; title: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-2.5" aria-label={title}>
            <h3 className="flex items-center gap-2 text-[12px] font-bold tracking-wide text-text-2 uppercase">
                <span
                    className={`numeric grid size-5 shrink-0 place-items-center rounded-full text-[10px] transition-colors duration-200 motion-reduce:transition-none ${done ? 'bg-accent text-on-accent' : 'bg-ink-800 text-text-2'}`}
                    aria-hidden="true"
                >
                    {done ? <Check size={11} strokeWidth={3.5} /> : number}
                </span>
                {title}
            </h3>
            {children}
        </section>
    );
}

function Notice({ tone, icon: Icon, children }: { tone: 'down' | 'demo'; icon: LucideIcon; children: ReactNode }) {
    const tones = { down: 'bg-down-soft/70 text-text-1 [&>svg]:text-down', demo: 'bg-demo-soft/70 text-text-1 [&>svg]:text-demo' };

    return (
        <p className={`flex gap-2.5 rounded-xl px-3.5 py-3 text-xs leading-relaxed ${tones[tone]}`} role={tone === 'down' ? 'alert' : undefined}>
            <Icon size={15} className="mt-px shrink-0" aria-hidden="true" />
            <span>{children}</span>
        </p>
    );
}

/**
 * The PIX withdrawal of the real account. The amount is reserved at once and
 * only leaves the balance when the provider confirms the transfer.
 */
function WithdrawForm({ realAccount, onDone }: { realAccount: RealAccountState; onDone: () => void }) {
    const push = useToasts((state) => state.push);
    const refreshWallet = useWallet((state) => state.refresh);
    const accountShown = useWallet((state) => state.summary?.environment);
    const selectAccount = useWallet((state) => state.select);
    const limits = realAccount.withdrawal_limits;
    const available = realAccount.wallet?.available_cents ?? 0;
    const blocked = withdrawBlockedReason(realAccount);

    const [lockedCents, setLockedCents] = useState(0);
    const [withdrawals, setWithdrawals] = useState<Withdrawal[] | null>(null);
    const [amount, setAmount] = useState('');
    const [keyType, setKeyType] = useState('cpf');
    const [pixKey, setPixKey] = useState('');
    const [savedKeys, setSavedKeys] = useState<SavedPixKey[]>([]);
    const [errors, setErrors] = useState<Errors>({});
    const [message, setMessage] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [canceling, setCanceling] = useState<string | null>(null);
    const [requested, setRequested] = useState<{ cents: number; destination: string } | null>(null);

    /** The history follows the account in use, and a withdrawal only appears on the real one. */
    const openHistory = async () => {
        onDone();

        if (accountShown === 'real') {
            router.visit('/transacoes');

            return;
        }

        await selectAccount('real', '/transacoes').catch(() => push({ tone: 'down', title: t('historyFailed') }));
    };

    const load = () =>
        api<{ data: Withdrawal[] }>('/withdrawals')
            .then(({ data }) => setWithdrawals(data))
            .catch(() => setWithdrawals([]));

    useEffect(() => {
        void load();
        api<PromotionsOverview>('/promotions')
            .then((overview) => setLockedCents(overview.locked_cents))
            .catch(() => undefined);
        // Keys saved under Métodos de pagamento, offered as one-tap destinations.
        api<{ data: SavedPixKey[] }>('/pix-keys')
            .then(({ data }) => setSavedKeys(data.filter((saved) => saved.key)))
            .catch(() => undefined);
    }, []);

    const withdrawable = Math.max(0, available - lockedCents);
    const amountCents = parseCents(amount);
    const amountError =
        amount === ''
            ? null
            : amountCents < limits.min_cents
              ? t('minimum', { amount: formatCents(limits.min_cents) })
              : amountCents > withdrawable
                ? lockedCents > 0 && amountCents <= available
                    ? t('bonusLocked')
                    : t('overAvailable')
                : amountCents > limits.max_cents
                  ? t('maximum', { amount: formatCents(limits.max_cents) })
                  : null;
    const amountShownError = errors.amount_cents ?? amountError;
    const amountDone = amountCents > 0 && amountError === null;
    const inProgress = (withdrawals ?? []).filter((withdrawal) => IN_PROGRESS.includes(withdrawal.status));
    const selectedType = keyTypeOf(keyType);
    /** A saved key as the field shows it, so picking one reads the same as typing it. */
    const savedValue = (saved: SavedPixKey) => keyTypeOf(saved.type).mask(saved.key ?? '');
    const chosenSaved = savedKeys.find((saved) => saved.type === keyType && savedValue(saved) === pixKey) ?? null;
    const keyComplete = selectedType.complete(pixKey);
    const keyError = keyType === 'cpf' && pixKey.replace(/\D/g, '').length === 11 && !keyComplete ? t('invalidCpf') : null;
    const keyShownError = errors.pix_key ?? keyError;
    const destination = keyComplete ? (chosenSaved?.label ? `${chosenSaved.label} · ${selectedType.label}` : `${selectedType.label} ${pixKey}`) : null;
    const ready = blocked === null && amountDone && keyComplete;

    const afterChange = async () => {
        await refreshWallet();
        router.reload({ only: ['realAccount', 'activeWallet', 'wallet', 'transactions'] });
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setSubmitting(true);
        setErrors({});
        setMessage(null);

        try {
            await api('/withdrawals', { method: 'POST', body: { amount_cents: amountCents, pix_key_type: keyType, pix_key: pixKey, idempotency_key: newIdempotencyKey() } });
            setRequested({ cents: amountCents, destination: destination ?? selectedType.label });
            setAmount('');
            void load();
            await afterChange();
        } catch (exception) {
            if (exception instanceof ApiError) {
                setErrors(Object.fromEntries(Object.entries(exception.errors).map(([field, list]) => [field, list[0]])) as Errors);
                setMessage(Object.keys(exception.errors).length === 0 ? exception.message : null);
            } else {
                setMessage(t('requestFailed'));
            }
        } finally {
            setSubmitting(false);
        }
    };

    const cancel = async (id: string) => {
        setCanceling(id);

        try {
            await api(`/withdrawals/${id}`, { method: 'DELETE' });
            push({ tone: 'neutral', title: t('canceled'), detail: t('backToBalance') });
            void load();
            await afterChange();
        } catch (exception) {
            push({ tone: 'down', title: exception instanceof ApiError ? exception.message : t('cancelFailed') });
        } finally {
            setCanceling(null);
        }
    };

    if (requested !== null) {
        const steps = [
            { title: t('received'), text: t('receivedText'), done: true },
            { title: t('sending'), text: t('sendingText'), done: false },
            { title: t('done'), text: t('doneText'), done: false },
        ];

        return (
            <div className="flex animate-rise flex-col gap-5">
                <div className="flex flex-col items-center gap-3 pt-1 text-center">
                    <span className="relative grid size-16 place-items-center rounded-full bg-up/15 text-up ring-8 ring-up/[0.06]">
                        <CheckCircle2 size={30} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-[17px] font-bold">{t('requested')}</h3>
                        <div className="numeric mt-1 text-[30px] leading-tight font-semibold">{formatCents(requested.cents)}</div>
                        <p className="mt-1 truncate text-xs text-text-3">{t('to', { destination: requested.destination })}</p>
                    </div>
                </div>

                <ol className="flex flex-col rounded-2xl bg-ink-950/60 p-4">
                    {steps.map((step, index) => (
                        <li key={step.title} className="relative flex gap-3 pb-4 last:pb-0">
                            {index < steps.length - 1 && <span className="absolute top-6 bottom-0 left-[11px] w-px bg-ink-700" aria-hidden="true" />}
                            <span className={`relative grid size-6 shrink-0 place-items-center rounded-full ${step.done ? 'bg-up text-ink-950' : 'bg-ink-800 text-text-3'}`} aria-hidden="true">
                                {step.done ? <Check size={13} strokeWidth={3.5} /> : <span className="numeric text-[10px] font-bold">{index + 1}</span>}
                            </span>
                            <div className="min-w-0 pt-0.5">
                                <div className={`text-[13px] font-semibold ${step.done ? 'text-text-1' : 'text-text-2'}`}>{step.title}</div>
                                <p className="mt-0.5 text-xs leading-relaxed text-text-3">{step.text}</p>
                            </div>
                        </li>
                    ))}
                </ol>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-text-3">
                    <Info size={13} aria-hidden="true" />
                    {t('cancelHint')}
                </p>

                <div className="grid grid-cols-2 gap-2">
                    <button type="button" className="btn btn-ghost h-11 border border-ink-700" onClick={() => void openHistory()}>
                        <ReceiptText size={16} aria-hidden="true" />
                        {t('history')}
                    </button>
                    <button type="button" className="btn btn-primary h-11" onClick={onDone}>
                        {t('finish')}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {lockedCents > 0 && (
                <Notice tone="demo" icon={Lock}>
                    {rich(t('locked'), { amount: () => <Money cents={lockedCents} />, balance: () => <Money cents={available} /> })}
                </Notice>
            )}

            {inProgress.length > 0 && (
                <section aria-label={t('inProgress')} className="flex flex-col gap-1.5">
                    {inProgress.map((withdrawal) => (
                        <div key={withdrawal.id} className="flex items-center gap-3 rounded-xl bg-ink-950/60 p-3 ring-1 ring-ink-800">
                            <Clock3 size={17} className="shrink-0 text-info" aria-hidden="true" />
                            <div className="min-w-0 flex-1">
                                <div className="flex items-baseline gap-2">
                                    <span className="numeric text-[13px] font-semibold">{formatCents(withdrawal.amount_cents)}</span>
                                    <span className={`text-[11px] font-semibold ${WITHDRAWAL_STATUS[withdrawal.status].tone}`}>{WITHDRAWAL_STATUS[withdrawal.status].label}</span>
                                </div>
                                <div className="truncate text-[11px] text-text-3">
                                    {withdrawal.pix_key_masked} · {formatDateTime(withdrawal.created_at)}
                                </div>
                            </div>
                            {withdrawal.status === 'requested' && (
                                <button type="button" className="btn btn-ghost btn-sm shrink-0" disabled={canceling === withdrawal.id} onClick={() => void cancel(withdrawal.id)}>
                                    {canceling === withdrawal.id ? t('canceling') : t('cancel')}
                                </button>
                            )}
                        </div>
                    ))}
                </section>
            )}

            {blocked && (
                <Notice tone="down" icon={Info}>
                    {blocked}
                </Notice>
            )}

            <form className="flex flex-col gap-5" onSubmit={(event) => void submit(event)}>
                <fieldset disabled={blocked !== null} className="flex flex-col gap-5 disabled:opacity-60">
                    <Step number={1} done={amountDone} title={t('amount')}>
                        <div
                            className={`rounded-2xl bg-ink-950/70 px-4 pt-3 pb-3.5 ring-1 transition-shadow duration-150 motion-reduce:transition-none ${amountShownError ? 'ring-down/70' : 'ring-ink-800 focus-within:ring-2 focus-within:ring-accent/60'}`}
                        >
                            <label htmlFor="withdraw-amount" className="text-[11px] font-semibold text-text-3">
                                {t('howMuch')}
                            </label>
                            <div className="mt-1 flex items-baseline gap-2">
                                <span className="text-[20px] font-semibold text-text-3">R$</span>
                                <input
                                    id="withdraw-amount"
                                    className="numeric w-full min-w-0 bg-transparent text-[32px] leading-tight font-semibold text-text-1 outline-none focus-visible:!outline-none placeholder:text-ink-600"
                                    inputMode="numeric"
                                    placeholder="0,00"
                                    autoComplete="off"
                                    value={amount}
                                    aria-invalid={amountShownError !== null}
                                    aria-describedby="withdraw-amount-hint"
                                    onChange={(event) => setAmount(maskAmount(event.target.value, amount))}
                                />
                            </div>
                            <p id="withdraw-amount-hint" className={`mt-1.5 text-xs ${amountShownError ? 'text-down' : 'text-text-3'}`}>
                                {amountShownError ?? t('range', { min: formatCents(limits.min_cents), max: formatCents(limits.max_cents) })}
                            </p>
                        </div>
                        <p className="mt-2 flex items-center justify-between gap-3 px-1 text-xs text-text-3" aria-live="polite">
                            <span className="flex items-center gap-1.5">
                                <Wallet size={13} className="text-real" aria-hidden="true" />
                                {t('withdrawable')}
                            </span>
                            <Money cents={withdrawable} className="text-[13px] font-semibold text-text-1" />
                        </p>
                    </Step>

                    <Step number={2} done={keyComplete} title={t('pixKey')}>
                        {savedKeys.length > 0 && (
                            <div className="flex flex-col gap-1.5" role="radiogroup" aria-label={t('destinationKey')}>
                                {savedKeys.map((saved) => {
                                    const chosen = chosenSaved?.id === saved.id;
                                    const type = keyTypeOf(saved.type);

                                    return (
                                        <button
                                            key={saved.id}
                                            type="button"
                                            role="radio"
                                            aria-checked={chosen}
                                            onClick={() => {
                                                setKeyType(saved.type);
                                                setPixKey(savedValue(saved));
                                            }}
                                            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left ring-1 transition-colors motion-reduce:transition-none ${chosen ? 'bg-accent/[0.06] ring-accent/60' : 'bg-ink-950/50 ring-ink-800 hover:ring-ink-600'}`}
                                        >
                                            <KeyRound size={17} className={`shrink-0 transition-colors ${chosen ? 'text-accent' : 'text-text-3'}`} aria-hidden="true" />
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-[13px] font-semibold">{saved.label || type.label}</span>
                                                <span className="numeric block truncate text-[11px] text-text-3">
                                                    {type.label} · {saved.masked}
                                                </span>
                                            </span>
                                            <span className={`grid size-5 shrink-0 place-items-center rounded-full border transition-colors ${chosen ? 'border-accent bg-accent text-on-accent' : 'border-ink-600'}`} aria-hidden="true">
                                                {chosen && <Check size={12} strokeWidth={3.5} />}
                                            </span>
                                        </button>
                                    );
                                })}
                                <div className="flex items-center gap-3 pt-1.5 text-[11px] text-text-3" aria-hidden="true">
                                    <span className="h-px flex-1 bg-ink-800" />
                                    {t('otherKey')}
                                    <span className="h-px flex-1 bg-ink-800" />
                                </div>
                            </div>
                        )}

                        <div className="segmented flex w-full" role="group" aria-label={t('keyType')}>
                            {KEY_TYPES.map((type) => (
                                <button
                                    key={type.value}
                                    type="button"
                                    className="chip flex-1 !px-0 text-[11px]"
                                    aria-pressed={keyType === type.value}
                                    onClick={() => {
                                        // Each type has its own format, so what was typed for another one is dropped.
                                        if (type.value !== keyType) setPixKey('');
                                        setKeyType(type.value);
                                    }}
                                >
                                    {type.label}
                                </button>
                            ))}
                        </div>
                        <div className="relative">
                            <selectedType.icon size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-3" aria-hidden="true" />
                            <input
                                id="withdraw-key"
                                className="field !pl-10 text-[16px] sm:text-[14px]"
                                autoComplete="off"
                                aria-label={t('keyOfType', { type: selectedType.label })}
                                placeholder={selectedType.placeholder}
                                inputMode={selectedType.inputMode}
                                maxLength={selectedType.maxLength}
                                spellCheck={false}
                                value={pixKey}
                                aria-invalid={keyShownError !== null}
                                aria-describedby="withdraw-key-hint"
                                onChange={(event) => setPixKey(selectedType.mask(event.target.value))}
                            />
                        </div>
                        <p id="withdraw-key-hint" className={`-mt-1 text-xs ${keyShownError ? 'text-down' : 'text-text-3'}`}>
                            {keyShownError ?? t('keyHint')}
                        </p>
                    </Step>

                    <dl className="flex flex-col divide-y divide-ink-800/80 rounded-2xl bg-ink-950/50 px-4 text-[12.5px]" aria-label={t('summary')}>
                        <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="text-text-3">{t('youRequest')}</dt>
                            <dd className="numeric text-[14px] font-semibold">{amountDone ? formatCents(amountCents) : '—'}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="shrink-0 text-text-3">{t('destination')}</dt>
                            <dd className="min-w-0 truncate text-right text-text-1">{destination ?? '—'}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="text-text-3">{t('fee')}</dt>
                            <dd className="text-right text-text-2">{limits.fee_paid_by_user ? t('feeUser') : t('feePlatform')}</dd>
                        </div>
                    </dl>

                    {message && (
                        <Notice tone="down" icon={Info}>
                            {message}
                        </Notice>
                    )}

                    {/* Stays in reach at the bottom of the card while the form scrolls on a short screen. */}
                    <div className="sticky bottom-0 z-10 -mx-5 -mb-5 bg-gradient-to-t from-ink-900 from-70% to-transparent px-5 pt-4 pb-5">
                        <button type="submit" className="btn btn-primary h-12 w-full text-[15px]" disabled={submitting || !ready}>
                            <ArrowUpFromLine size={17} aria-hidden="true" />
                            {submitting ? t('submitting') : amountDone ? t('withdrawAmount', { amount: formatCents(amountCents) }) : t('request')}
                        </button>
                    </div>
                </fieldset>
            </form>
        </div>
    );
}

/**
 * Withdrawal in a card over the current page, the counterpart of the deposit
 * card.
 */
export function WithdrawDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { props } = usePage<SharedProps>();
    const realAccount = props.realAccount;
    return (
        <WalletDialog
            open={open}
            onClose={onClose}
            label={t('withdraw')}
            icon={<PixMark size={22} />}
            title={t('title')}
            subtitle={t('subtitle')}
            footer={
                <>
                    <ShieldCheck size={14} className="shrink-0 text-up" aria-hidden="true" />
                    {t('footer')}
                </>
            }
        >
            {realAccount && <WithdrawForm realAccount={realAccount} onDone={onClose} />}
        </WalletDialog>
    );
}
