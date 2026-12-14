import { router } from '@inertiajs/react';
import { RotateCcw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { formatCents } from '@/lib/format';
import { maskAmount, parseCents, typedAmount } from '@/lib/money';
import { useToasts } from '@/stores/toasts';
import { useWallet } from '@/stores/wallet';

export type DemoResetLimits = { options_cents: number[]; min_cents: number; max_cents: number };

/**
 * Small card that sets the demo balance to a typed or suggested amount. The
 * history stays: the reset is one more entry in the statement.
 */
export function DemoResetDialog({ open, onClose, limits }: { open: boolean; onClose: () => void; limits: DemoResetLimits }) {
    const push = useToasts((state) => state.push);
    const refreshWallet = useWallet((state) => state.refresh);
    const [amount, setAmount] = useState(() => typedAmount(limits.options_cents[1] ?? limits.min_cents));
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const amountCents = parseCents(amount);
    const rangeError = amount === '' ? null : amountCents < limits.min_cents || amountCents > limits.max_cents ? `Escolha um valor entre ${formatCents(limits.min_cents)} e ${formatCents(limits.max_cents)}.` : null;
    const shownError = error ?? rangeError;

    const close = () => {
        setError(null);
        onClose();
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError(null);

        try {
            await api('/wallet/demo/reset', { method: 'POST', body: { amount_cents: amountCents } });
            await refreshWallet();
            push({ tone: 'up', title: 'Saldo demo reiniciado', detail: `Seu novo saldo é ${formatCents(amountCents)}.` });
            router.reload({ only: ['wallet', 'entries', 'demoWallet', 'activeWallet'] });
            close();
        } catch (exception) {
            setError(exception instanceof ApiError ? (exception.firstError('amount_cents') ?? exception.message) : 'Não foi possível reiniciar o saldo.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal open={open} title="Reiniciar saldo demo" onClose={close}>
            <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
                <p className="-mt-2 text-[13px] leading-relaxed text-text-2">Escolha o novo saldo virtual. O histórico continua no extrato.</p>

                <div>
                    <div
                        className={`rounded-2xl bg-ink-950/70 px-4 pt-3 pb-3.5 ring-1 transition-shadow duration-150 motion-reduce:transition-none ${shownError ? 'ring-down/70' : 'ring-ink-800 focus-within:ring-2 focus-within:ring-accent/60'}`}
                    >
                        <label htmlFor="demo-reset-amount" className="text-[11px] font-semibold text-text-3">
                            Novo saldo
                        </label>
                        <div className="mt-1 flex items-baseline gap-2">
                            <span className="text-[18px] font-semibold text-text-3">R$</span>
                            <input
                                id="demo-reset-amount"
                                className="numeric w-full min-w-0 bg-transparent text-[28px] leading-tight font-semibold text-text-1 outline-none focus-visible:!outline-none placeholder:text-ink-600"
                                inputMode="numeric"
                                placeholder="0,00"
                                autoComplete="off"
                                autoFocus
                                value={amount}
                                aria-invalid={shownError !== null}
                                aria-describedby="demo-reset-hint"
                                onChange={(event) => {
                                    setAmount(maskAmount(event.target.value, amount));
                                    setError(null);
                                }}
                            />
                        </div>
                    </div>
                    <p id="demo-reset-hint" className={`mt-1.5 px-1 text-xs ${shownError ? 'text-down' : 'text-text-3'}`} role={shownError ? 'alert' : undefined}>
                        {shownError ?? `De ${formatCents(limits.min_cents)} a ${formatCents(limits.max_cents)}.`}
                    </p>
                </div>

                <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Valores sugeridos">
                    {limits.options_cents.map((cents) => (
                        <button
                            key={cents}
                            type="button"
                            aria-pressed={amountCents === cents}
                            onClick={() => {
                                setAmount(typedAmount(cents));
                                setError(null);
                            }}
                            className={`numeric h-9 rounded-xl border text-[12px] font-semibold transition-colors ${amountCents === cents ? 'border-accent bg-accent/10 text-accent' : 'border-ink-700 text-text-2 hover:border-ink-600 hover:text-text-1'}`}
                        >
                            {formatCents(cents).replace(',00', '')}
                        </button>
                    ))}
                </div>

                <div className="mt-1 grid grid-cols-2 gap-2">
                    <button type="button" className="btn btn-ghost h-11 border border-ink-700" onClick={close}>
                        Cancelar
                    </button>
                    <button type="submit" className="btn btn-primary h-11" disabled={busy || amount === '' || rangeError !== null}>
                        <RotateCcw size={16} className="shrink-0" aria-hidden="true" />
                        {busy ? 'Reiniciando…' : 'Reiniciar saldo'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
