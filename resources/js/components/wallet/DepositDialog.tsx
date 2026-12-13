import { usePage } from '@inertiajs/react';
import { Landmark, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Money } from '@/components/ui';
import { api } from '@/lib/api';
import type { Deposit, SharedProps } from '@/lib/types';
import { DepositPanel, depositBlockedReason } from './DepositPanel';
import { OpenRealAccount } from './OpenRealAccount';
import { WalletDialog } from './WalletDialog';

/**
 * PIX deposit in a card over the current page. The money always goes to the
 * real account; without one, the card opens it first.
 */
export function DepositDialog({ open, onClose, coupon = null }: { open: boolean; onClose: () => void; coupon?: string | null }) {
    const { props } = usePage<SharedProps>();
    const realAccount = props.realAccount;
    const [pending, setPending] = useState<Deposit | null | undefined>(undefined);

    useEffect(() => {
        if (!open || !realAccount?.opened) return;

        let active = true;
        setPending(undefined);
        api<{ data: Deposit[] }>('/deposits')
            .then(({ data }) => active && setPending(data.find((deposit) => deposit.status === 'pending' && deposit.pix_code !== null) ?? null))
            .catch(() => active && setPending(null));

        return () => {
            active = false;
        };
    }, [open, realAccount?.opened]);

    const opened = realAccount?.opened ?? false;

    return (
        <WalletDialog
            open={open}
            onClose={onClose}
            label={opened ? 'Depositar' : 'Abrir conta real'}
            icon={<Landmark size={19} aria-hidden="true" />}
            title={opened ? 'Depositar' : 'Abrir conta real'}
            subtitle={
                opened ? (
                    <>
                        Conta real{realAccount?.wallet ? ' · saldo ' : ''}
                        {realAccount?.wallet && <Money cents={realAccount.wallet.available_cents} />}
                    </>
                ) : (
                    'Leva menos de um minuto'
                )
            }
            footer={
                <>
                    <ShieldCheck size={14} className="shrink-0 text-up" aria-hidden="true" />
                    PIX processado pela AmploPay. Você paga no app do seu banco; a Nivora nunca pede sua senha bancária.
                </>
            }
        >
            {!opened ? (
                realAccount?.enabled ? (
                    <OpenRealAccount />
                ) : (
                    <p className="text-center text-[13px] leading-relaxed text-text-2">A abertura de contas reais está suspensa no momento. Você pode continuar treinando na conta demo.</p>
                )
            ) : pending === undefined ? (
                <div className="flex flex-col gap-3" aria-busy="true">
                    <div className="skeleton h-10 rounded-xl" />
                    <div className="skeleton h-8 rounded-xl" />
                    <div className="skeleton h-11 rounded-xl" />
                </div>
            ) : (
                <DepositPanel
                    embedded
                    initial={pending}
                    disabledReason={depositBlockedReason(realAccount)}
                    limits={{ min: realAccount!.deposit_limits.min_cents, max: realAccount!.deposit_limits.max_cents }}
                    expiryMinutes={realAccount!.deposit_limits.expiry_minutes}
                    initialCoupon={coupon}
                />
            )}
        </WalletDialog>
    );
}
