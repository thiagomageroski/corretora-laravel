import { Link, router, usePage } from '@inertiajs/react';
import { ArrowUpFromLine, CheckCircle2, Clock3, KeyRound, Lock, ReceiptText, ShieldCheck, Wallet } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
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
import { OpenRealAccount } from './OpenRealAccount';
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
    { value: 'cpf', label: 'CPF', placeholder: '000.000.000-00', maxLength: 14, inputMode: 'numeric', mask: maskCpf, complete: (value) => isValidCpf(value) },
    { value: 'email', label: 'E-mail', placeholder: 'voce@exemplo.com', maxLength: 77, inputMode: 'email', mask: (value) => value.replace(/\s/g, ''), complete: (value) => /^[^@]+@[^@]+\.[^@]+$/.test(value) },
    { value: 'phone', label: 'Celular', placeholder: '(11) 99999-9999', maxLength: 19, inputMode: 'tel', mask: formatPhone, complete: (value) => phoneDigits(value).length >= 10 },
    { value: 'random', label: 'Aleatória', placeholder: '00000000-0000-0000-0000-000000000000', maxLength: 36, inputMode: 'text', mask: maskRandomKey, complete: (value) => value.length === 36 },
];

const IN_PROGRESS: Withdrawal['status'][] = ['requested', 'sending', 'processing'];

type Errors = Partial<Record<'amount_cents' | 'pix_key_type' | 'pix_key', string>>;

/** Why the real account cannot send money out right now, if it cannot. */
function withdrawBlockedReason(realAccount: RealAccountState): string | null {
    if (realAccount.status === 'frozen') return 'Sua conta real está bloqueada para saques. Fale com o suporte.';
    if (!realAccount.payments_configured || !realAccount.webhook_ready) return 'Saques indisponíveis no momento. Tente de novo em alguns minutos.';

    return null;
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
    const [requested, setRequested] = useState<number | null>(null);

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
    const inProgress = (withdrawals ?? []).filter((withdrawal) => IN_PROGRESS.includes(withdrawal.status));
    const selectedType = KEY_TYPES.find((type) => type.value === keyType) ?? KEY_TYPES[0];
    /** A saved key as the field shows it, so picking one reads the same as typing it. */
    const savedValue = (saved: SavedPixKey) => (KEY_TYPES.find((type) => type.value === saved.type) ?? KEY_TYPES[0]).mask(saved.key ?? '');
    const keyComplete = selectedType.complete(pixKey);
    const keyError = keyType === 'cpf' && pixKey.replace(/\D/g, '').length === 11 && !keyComplete ? 'CPF inválido. Confira os números.' : null;
    const ready = blocked === null && amountCents > 0 && amountError === null && keyComplete;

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
            setRequested(amountCents);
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
        return (
            <div className="flex animate-rise flex-col items-center gap-4 py-2 text-center">
                <span className="grid size-14 place-items-center rounded-full bg-up/15 text-up">
                    <CheckCircle2 size={28} aria-hidden="true" />
                </span>
                <div>
                    <h3 className="text-lg font-bold">Saque solicitado</h3>
                    <div className="numeric mt-1 text-[26px] font-semibold">{formatCents(requested)}</div>
                </div>
                <ol className="flex w-full flex-col gap-2.5 rounded-2xl border border-ink-800 bg-ink-950/60 p-4 text-left text-xs text-text-2">
                    {['O valor saiu do seu saldo disponível e fica reservado.', 'A transferência é enviada para a sua chave PIX.', 'Quando o banco confirma, o saque aparece como concluído.'].map((text, index) => (
                        <li key={text} className="flex gap-2.5">
                            <span className={`numeric grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${index === 0 ? 'bg-up/15 text-up' : 'bg-ink-800 text-text-3'}`}>{index + 1}</span>
                            {text}
                        </li>
                    ))}
                </ol>
                <p className="text-[11px] text-text-3">Enquanto estiver em análise, você pode cancelar e o valor volta na hora.</p>
                <div className="grid w-full grid-cols-2 gap-2">
                    <Link href="/transacoes?conta=real" className="btn btn-ghost border border-ink-700" onClick={onDone}>
                        <ReceiptText size={16} aria-hidden="true" />
                        Ver histórico
                    </Link>
                    <button type="button" className="btn btn-primary" onClick={onDone}>
                        Concluir
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <section className="relative overflow-hidden rounded-2xl border border-real/30 bg-gradient-to-br from-real-soft/60 to-ink-950/60 p-4" aria-label="Saldo para saque">
                <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-real uppercase">
                        <Wallet size={13} aria-hidden="true" />
                        Disponível para saque
                    </span>
                    <PixMark size={22} />
                </div>
                <Money cents={withdrawable} className="mt-1.5 block text-[26px] font-semibold" />
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-text-3">
                    <span>
                        Saldo real <Money cents={available} />
                    </span>
                    {lockedCents > 0 && (
                        <span className="flex items-center gap-1 text-demo">
                            <Lock size={11} aria-hidden="true" />
                            <Money cents={lockedCents} /> preso ao bônus até cumprir o rollover
                        </span>
                    )}
                </div>
            </section>

            {inProgress.length > 0 && (
                <section aria-label="Saques em andamento" className="flex flex-col gap-2">
                    <span className="label">Em andamento</span>
                    {inProgress.map((withdrawal) => (
                        <div key={withdrawal.id} className="flex items-center gap-3 rounded-xl border border-ink-800 bg-ink-950/60 p-3">
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-ink-800 text-info">
                                <Clock3 size={15} aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <div className="numeric text-[13px] font-semibold">{formatCents(withdrawal.amount_cents)}</div>
                                <div className="truncate text-[11px] text-text-3">
                                    <span className={`font-semibold ${WITHDRAWAL_STATUS[withdrawal.status].tone}`}>{WITHDRAWAL_STATUS[withdrawal.status].label}</span> · PIX {withdrawal.pix_key_masked} ·{' '}
                                    {formatDateTime(withdrawal.created_at)}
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

            {blocked && <p className="rounded-xl border border-down/40 bg-down-soft p-3 text-xs leading-relaxed text-text-1">{blocked}</p>}

            <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
                <fieldset disabled={blocked !== null} className="flex flex-col gap-4 disabled:opacity-60">
                    <div>
                        <label className="label" htmlFor="withdraw-amount">
                            Valor do saque
                        </label>
                        <div className="relative mt-1.5">
                            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[17px] font-semibold text-text-2">R$</span>
                            <input
                                id="withdraw-amount"
                                className="field numeric !h-14 !pl-12 !text-[22px] font-semibold"
                                inputMode="numeric"
                                placeholder="0,00"
                                autoComplete="off"
                                value={amount}
                                aria-invalid={amountError !== null || errors.amount_cents !== undefined}
                                onChange={(event) => setAmount(maskAmount(event.target.value, amount))}
                            />
                        </div>
                        {(errors.amount_cents ?? amountError) ? (
                            <p className="mt-1.5 text-xs text-down">{errors.amount_cents ?? amountError}</p>
                        ) : (
                            <p className="mt-1.5 text-xs text-text-3">
                                De {formatCents(limits.min_cents)} a {formatCents(limits.max_cents)} por saque.
                            </p>
                        )}
                    </div>

                    {savedKeys.length > 0 && (
                        <div className="flex flex-col gap-2">
                            <span className="label">Chave PIX de destino</span>
                            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chaves PIX salvas">
                                {savedKeys.map((saved) => {
                                    const chosen = keyType === saved.type && pixKey === savedValue(saved);

                                    return (
                                        <button
                                            key={saved.id}
                                            type="button"
                                            aria-pressed={chosen}
                                            onClick={() => {
                                                setKeyType(saved.type);
                                                setPixKey(savedValue(saved));
                                            }}
                                            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${chosen ? 'border-accent bg-accent/10 text-accent' : 'border-ink-700 text-text-2 hover:border-ink-600 hover:text-text-1'}`}
                                        >
                                            <KeyRound size={13} aria-hidden="true" />
                                            {saved.label || saved.masked}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col gap-2.5">
                        <span className="label">Chave PIX</span>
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
                        <input
                            id="withdraw-key"
                            className="field"
                            autoComplete="off"
                            aria-label="Chave PIX"
                            placeholder={selectedType.placeholder}
                            inputMode={selectedType.inputMode}
                            maxLength={selectedType.maxLength}
                            spellCheck={false}
                            value={pixKey}
                            aria-invalid={errors.pix_key !== undefined || keyError !== null}
                            onChange={(event) => setPixKey(selectedType.mask(event.target.value))}
                        />
                        <p className={`text-xs ${(errors.pix_key ?? keyError) ? 'text-down' : 'text-text-3'}`}>{errors.pix_key ?? keyError ?? 'A chave precisa estar registrada no seu CPF, o mesmo da conta real.'}</p>
                    </div>

                    <dl className="flex flex-col gap-2 rounded-2xl border border-ink-800 bg-ink-950/60 p-3.5 text-xs">
                        <div className="flex justify-between gap-3">
                            <dt className="text-text-3">Valor solicitado</dt>
                            <dd className="numeric font-semibold">{amountCents > 0 && amountError === null ? formatCents(amountCents) : '—'}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt className="text-text-3">Tarifa do PIX</dt>
                            <dd className="text-right text-text-2">{limits.fee_paid_by_user ? 'Descontada do valor recebido' : 'Por conta da Nivora'}</dd>
                        </div>
                    </dl>

                    {message && (
                        <p className="rounded-xl border border-down/40 bg-down-soft p-3 text-xs text-text-1" role="alert">
                            {message}
                        </p>
                    )}

                    <button type="submit" className="btn btn-primary h-12 text-[15px]" disabled={submitting || !ready}>
                        <ArrowUpFromLine size={17} aria-hidden="true" />
                        {submitting ? 'Enviando…' : amountCents > 0 && amountError === null ? `Sacar ${formatCents(amountCents)}` : 'Solicitar saque'}
                    </button>
                </fieldset>
            </form>
        </div>
    );
}

/**
 * Withdrawal in a card over the current page, the counterpart of the deposit
 * card. Without a real account it opens one first.
 */
export function WithdrawDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { props } = usePage<SharedProps>();
    const realAccount = props.realAccount;
    const opened = realAccount?.opened ?? false;

    return (
        <WalletDialog
            open={open}
            onClose={onClose}
            label={opened ? 'Sacar' : 'Abrir conta real'}
            icon={<ArrowUpFromLine size={19} aria-hidden="true" />}
            title={opened ? 'Sacar via PIX' : 'Abrir conta real'}
            subtitle={opened ? 'Da conta real para uma chave no seu CPF' : 'Para sacar, abra primeiro a conta real'}
            footer={
                <>
                    <ShieldCheck size={14} className="shrink-0 text-up" aria-hidden="true" />
                    Saques só vão para chaves PIX no seu CPF. Transferência processada pela AmploPay.
                </>
            }
        >
            {!realAccount ? null : !opened ? (
                realAccount.enabled ? (
                    <OpenRealAccount />
                ) : (
                    <p className="text-center text-[13px] leading-relaxed text-text-2">A abertura de contas reais está suspensa no momento.</p>
                )
            ) : (
                <WithdrawForm realAccount={realAccount} onDone={onClose} />
            )}
        </WalletDialog>
    );
}
