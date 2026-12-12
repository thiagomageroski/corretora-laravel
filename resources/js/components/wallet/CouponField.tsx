import { CheckCircle2, Gift, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '@/lib/api';
import { formatCents } from '@/lib/format';
import type { Coupon, PromotionsOverview } from '@/lib/types';

/** Bonus a coupon gives on a deposit, as the server computes it. */
export function bonusFor(coupon: Pick<Coupon, 'bonus_bps' | 'max_bonus_cents'>, depositCents: number): number {
    return Math.min(coupon.max_bonus_cents, Math.floor((depositCents * coupon.bonus_bps) / 10_000));
}

export function bonusPercent(bps: number): string {
    return `${(bps / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}

/**
 * The coupon typed or chosen for a deposit. The server checks it again when
 * the charge is created and credits the bonus only after the payment.
 */
export function useCoupon(initialCode: string | null) {
    const [open, setOpen] = useState(initialCode !== null);
    const [code, setCode] = useState(initialCode ?? '');
    const [applied, setApplied] = useState<Coupon | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [checking, setChecking] = useState(false);

    const apply = useCallback(async (value: string) => {
        const trimmed = value.trim();

        if (trimmed === '') return;

        setChecking(true);
        setError(null);

        try {
            setApplied(await api<Coupon>('/promotions/check', { method: 'POST', body: { code: trimmed } }));
        } catch (exception) {
            setApplied(null);
            setError(exception instanceof ApiError ? exception.message : 'Não foi possível verificar o cupom.');
        } finally {
            setChecking(false);
        }
    }, []);

    useEffect(() => {
        if (initialCode) void apply(initialCode);
    }, [initialCode, apply]);

    const remove = () => {
        setApplied(null);
        setCode('');
        setError(null);
    };

    return { open, setOpen, code, setCode, applied, error, checking, apply, remove };
}

export type CouponState = ReturnType<typeof useCoupon>;

/** The client's coupons that a deposit could use now. */
function useMyCoupons(): Coupon[] {
    const [coupons, setCoupons] = useState<Coupon[]>([]);

    useEffect(() => {
        let active = true;

        api<PromotionsOverview>('/promotions')
            .then((overview) => active && setCoupons(overview.coupons.filter((coupon) => !coupon.reserved)))
            .catch(() => undefined);

        return () => {
            active = false;
        };
    }, []);

    return coupons;
}

export function CouponField({ coupon, amountCents }: { coupon: CouponState; amountCents: number }) {
    const mine = useMyCoupons();

    if (!coupon.open) {
        return (
            <button type="button" className="-mt-1 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-accent hover:underline" onClick={() => coupon.setOpen(true)}>
                <Gift size={14} aria-hidden="true" />
                {mine.length > 0 ? `Usar um cupom de bônus (você tem ${mine.length})` : 'Tenho um cupom de bônus'}
            </button>
        );
    }

    const applied = coupon.applied;

    if (applied) {
        const belowMinimum = amountCents < applied.min_deposit_cents;
        const bonus = bonusFor(applied, amountCents);

        return (
            <div className={`rounded-2xl border p-3.5 ${belowMinimum ? 'border-down/40 bg-down-soft' : 'border-accent/40 bg-accent/[0.06]'}`}>
                <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                        <CheckCircle2 size={17} className={`mt-0.5 shrink-0 ${belowMinimum ? 'text-down' : 'text-accent'}`} aria-hidden="true" />
                        <div className="min-w-0">
                            <div className={`text-[10.5px] font-bold tracking-wider uppercase ${belowMinimum ? 'text-down' : 'text-accent'}`}>Cupom aplicado</div>
                            <div className="mt-0.5 text-[13px] font-bold">{applied.title}</div>
                            <p className="mt-0.5 text-xs leading-relaxed text-text-2">
                                {belowMinimum ? (
                                    `Este cupom vale para depósitos a partir de ${formatCents(applied.min_deposit_cents)}.`
                                ) : (
                                    <>
                                        Você recebe <strong className="numeric text-text-1">+{formatCents(bonus)}</strong> de bônus quando o PIX for confirmado.
                                    </>
                                )}
                            </p>
                        </div>
                    </div>
                    <button type="button" aria-label="Remover cupom" className="grid size-7 shrink-0 place-items-center rounded-lg text-text-3 hover:bg-ink-800 hover:text-text-1" onClick={coupon.remove}>
                        <X size={15} aria-hidden="true" />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div>
            {mine.length > 0 && (
                <div className="mb-3">
                    <div className="label">Seus cupons</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {mine.map((option) => (
                            <button
                                key={option.code}
                                type="button"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/[0.06] px-2.5 py-1.5 text-left text-xs font-semibold transition-colors hover:border-accent"
                                disabled={coupon.checking}
                                onClick={() => {
                                    coupon.setCode(option.code);
                                    void coupon.apply(option.code);
                                }}
                            >
                                <span className="numeric text-accent">+{bonusPercent(option.bonus_bps)}</span>
                                <span className="text-text-2">até {formatCents(option.max_bonus_cents)}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
            <label className="label" htmlFor="deposit-coupon">
                Cupom de bônus (opcional)
            </label>
            <div className="mt-1.5 flex gap-1.5">
                <input
                    id="deposit-coupon"
                    className="field min-w-0 flex-1 uppercase"
                    autoComplete="off"
                    maxLength={32}
                    placeholder="EX.: BONUS100"
                    value={coupon.code}
                    aria-invalid={coupon.error !== null ? true : undefined}
                    onChange={(event) => coupon.setCode(event.target.value.toUpperCase())}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            void coupon.apply(coupon.code);
                        }
                    }}
                />
                <button type="button" className="btn btn-ghost shrink-0" disabled={coupon.checking || coupon.code.trim() === ''} onClick={() => void coupon.apply(coupon.code)}>
                    {coupon.checking ? 'Verificando…' : 'Aplicar'}
                </button>
            </div>
            {coupon.error && (
                <p className="mt-1.5 text-xs text-down" role="alert">
                    {coupon.error}
                </p>
            )}
        </div>
    );
}
