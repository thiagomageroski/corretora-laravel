import { Link, router, usePage } from '@inertiajs/react';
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
import { WITHDRAWAL_STATUS } from './PaymentHistory';
import { WalletDialog } from './WalletDialog';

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

const KEY_TYPES: KeyType[] = [
    { value: 'cpf', label: 'CPF', icon: IdCard, placeholder: '000.000.000-00', maxLength: 14, inputMode: 'numeric', mask: maskCpf, complete: (value) => isValidCpf(value) },
    { value: 'email', label: 'E-mail', icon: Mail, placeholder: 'voce@exemplo.com', maxLength: 77, inputMode: 'email', mask: (value) => value.replace(/\s/g, ''), complete: (value) => /^[^@]+@[^@]+\.[^@]+$/.test(value) },
    { value: 'phone', label: 'Celular', icon: Smartphone, placeholder: '(11) 99999-9999', maxLength: 19, inputMode: 'tel', mask: formatPhone, complete: (value) => phoneDigits(value).length >= 10 },
    { value: 'random', label: 'Aleatória', icon: Shuffle, placeholder: '00000000-0000-0000-0000-000000000000', maxLength: 36, inputMode: 'text', mask: maskRandomKey, complete: (value) => value.length === 36 },
];

const IN_PROGRESS: Withdrawal['status'][] = ['requested', 'sending', 'processing'];

type Errors = Partial<Record<'amount_cents' | 'pix_key_type' | 'pix_key', string>>;

function keyTypeOf(value: string): KeyType {
    return KEY_TYPES.find((type) => type.value === value) ?? KEY_TYPES[0];
}

/** Why the real account cannot send money out right now, if it cannot. */
function withdrawBlockedReason(realAccount: RealAccountState): string | null {
    if (realAccount.status === 'frozen') return 'Sua conta real está bloqueada para saques. Fale com o suporte.';
    if (!realAccount.payments_configured || !realAccount.webhook_ready) return 'Saques indisponíveis no momento. Tente de novo em alguns minutos.';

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
              ? `O mínimo é ${formatCents(limits.min_cents)}.`
              : amountCents > withdrawable
                ? lockedCents > 0 && amountCents <= available
                    ? 'Parte do saldo está bloqueada pelo bônus.'
                    : 'Maior que o saldo disponível para saque.'
                : amountCents > limits.max_cents
                  ? `O máximo por saque é ${formatCents(limits.max_cents)}.`
                  : null;
    const amountShownError = errors.amount_cents ?? amountError;
    const amountDone = amountCents > 0 && amountError === null;
    const inProgress = (withdrawals ?? []).filter((withdrawal) => IN_PROGRESS.includes(withdrawal.status));
    const selectedType = keyTypeOf(keyType);
    /** A saved key as the field shows it, so picking one reads the same as typing it. */
    const savedValue = (saved: SavedPixKey) => keyTypeOf(saved.type).mask(saved.key ?? '');
    const chosenSaved = savedKeys.find((saved) => saved.type === keyType && savedValue(saved) === pixKey) ?? null;
    const keyComplete = selectedType.complete(pixKey);
    const keyError = keyType === 'cpf' && pixKey.replace(/\D/g, '').length === 11 && !keyComplete ? 'CPF inválido. Confira os números.' : null;
    const keyShownError = errors.pix_key ?? keyError;
    const destination = keyComplete ? (chosenSaved?.label ? `${chosenSaved.label} · ${selectedType.label}` : `${selectedType.label} ${pixKey}`) : null;
    const ready = blocked === null && amountDone && keyComplete;

    const afterChange = async () => {
        await refreshWallet();
        router.reload({ only: ['realAccount', 'activeWallet', 'wallet', 'withdrawals', 'entries', 'totals'] });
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
                setMessage('Não foi possível solicitar o saque. Tente de novo.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    const cancel = async (id: string) => {
        setCanceling(id);

        try {
            await api(`/withdrawals/${id}`, { method: 'DELETE' });
            push({ tone: 'neutral', title: 'Saque cancelado', detail: 'O valor voltou para o saldo disponível.' });
            void load();
            await afterChange();
        } catch (exception) {
            push({ tone: 'down', title: exception instanceof ApiError ? exception.message : 'Não foi possível cancelar.' });
        } finally {
            setCanceling(null);
        }
    };

    if (requested !== null) {
        const steps = [
            { title: 'Pedido recebido', text: 'O valor saiu do saldo disponível e ficou reservado.', done: true },
            { title: 'Verificação e envio', text: 'Conferimos o pedido e enviamos o PIX para a sua chave.', done: false },
            { title: 'Concluído', text: 'Quando o banco confirma, o saque aparece como concluído.', done: false },
        ];

        return (
            <div className="flex animate-rise flex-col gap-5">
                <div className="flex flex-col items-center gap-3 pt-1 text-center">
                    <span className="relative grid size-16 place-items-center rounded-full bg-up/15 text-up ring-8 ring-up/[0.06]">
                        <CheckCircle2 size={30} aria-hidden="true" />
                    </span>
                    <div>
                        <h3 className="text-[17px] font-bold">Saque solicitado</h3>
                        <div className="numeric mt-1 text-[30px] leading-tight font-semibold">{formatCents(requested.cents)}</div>
                        <p className="mt-1 truncate text-xs text-text-3">Para {requested.destination}</p>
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
                    Enquanto estiver em análise, você pode cancelar e o valor volta na hora.
                </p>

                <div className="grid grid-cols-2 gap-2">
                    <Link href="/transacoes?conta=real" className="btn btn-ghost h-11 border border-ink-700" onClick={onDone}>
                        <ReceiptText size={16} aria-hidden="true" />
                        Ver histórico
                    </Link>
                    <button type="button" className="btn btn-primary h-11" onClick={onDone}>
                        Concluir
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {lockedCents > 0 && (
                <Notice tone="demo" icon={Lock}>
                    <Money cents={lockedCents} /> do seu saldo real (<Money cents={available} />) está preso ao bônus até você cumprir o rollover.
                </Notice>
            )}

            {inProgress.length > 0 && (
                <section aria-label="Saques em andamento" className="flex flex-col gap-1.5">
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
                                    {canceling === withdrawal.id ? 'Cancelando…' : 'Cancelar'}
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
                    <Step number={1} done={amountDone} title="Valor">
                        <div
                            className={`rounded-2xl bg-ink-950/70 px-4 pt-3 pb-3.5 ring-1 transition-shadow duration-150 motion-reduce:transition-none ${amountShownError ? 'ring-down/70' : 'ring-ink-800 focus-within:ring-2 focus-within:ring-accent/60'}`}
                        >
                            <label htmlFor="withdraw-amount" className="text-[11px] font-semibold text-text-3">
                                Quanto você quer sacar?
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
                                {amountShownError ?? `De ${formatCents(limits.min_cents)} a ${formatCents(limits.max_cents)} por saque.`}
                            </p>
                        </div>
                        <p className="mt-2 flex items-center justify-between gap-3 px-1 text-xs text-text-3" aria-live="polite">
                            <span className="flex items-center gap-1.5">
                                <Wallet size={13} className="text-real" aria-hidden="true" />
                                Disponível para saque
                            </span>
                            <Money cents={withdrawable} className="text-[13px] font-semibold text-text-1" />
                        </p>
                    </Step>

                    <Step number={2} done={keyComplete} title="Chave PIX">
                        {savedKeys.length > 0 && (
                            <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Chave PIX de destino">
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
                                    ou use outra chave
                                    <span className="h-px flex-1 bg-ink-800" />
                                </div>
                            </div>
                        )}

                        <div className="segmented flex w-full" role="group" aria-label="Tipo de chave PIX">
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
                                aria-label={`Chave PIX (${selectedType.label})`}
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
                            {keyShownError ?? 'A chave precisa estar registrada no seu CPF, o mesmo da conta real.'}
                        </p>
                    </Step>

                    <dl className="flex flex-col divide-y divide-ink-800/80 rounded-2xl bg-ink-950/50 px-4 text-[12.5px]" aria-label="Resumo do saque">
                        <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="text-text-3">Você solicita</dt>
                            <dd className="numeric text-[14px] font-semibold">{amountDone ? formatCents(amountCents) : '—'}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="shrink-0 text-text-3">Destino</dt>
                            <dd className="min-w-0 truncate text-right text-text-1">{destination ?? '—'}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="text-text-3">Tarifa do PIX</dt>
                            <dd className="text-right text-text-2">{limits.fee_paid_by_user ? 'Descontada do valor recebido' : 'Por conta da Nivora'}</dd>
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
                            {submitting ? 'Enviando…' : amountDone ? `Sacar ${formatCents(amountCents)}` : 'Solicitar saque'}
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
            label="Sacar"
            icon={<PixMark size={22} />}
            title="Sacar via PIX"
            subtitle="Para uma chave PIX no seu CPF"
            footer={
                <>
                    <ShieldCheck size={14} className="shrink-0 text-up" aria-hidden="true" />
                    Saques só vão para chaves PIX no seu CPF. Transferência processada pela AmploPay.
                </>
            }
        >
            {realAccount && <WithdrawForm realAccount={realAccount} onDone={onClose} />}
        </WalletDialog>
    );
}
