import { usePage } from '@inertiajs/react';
import { Landmark, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Money } from '@/components/ui';
import { api } from '@/lib/api';
import type { Deposit, SharedProps } from '@/lib/types';
import { DepositPanel, depositBlockedReason } from './DepositPanel';
import { WalletDialog } from './WalletDialog';
import { defineMessages, useMessages } from '@/lib/i18n';

const MESSAGES = defineMessages({
    deposit: ['Depositar', 'Deposit', 'Depositar'],
    realAccount: ['Conta real', 'Real account', 'Cuenta real'],
    balance: [' · saldo ', ' · balance ', ' · saldo '],
    footer: [
        'PIX processado pela AmploPay. Você paga no app do seu banco; a FastBroker nunca pede sua senha bancária.',
        'PIX processed by AmploPay. You pay in your banking app; FastBroker never asks for your bank password.',
        'PIX procesado por AmploPay. Pagas en la app de tu banco; FastBroker nunca pide tu contraseña bancaria.',
    ],
});

/**
 * PIX deposit in a card over the current page. The money always goes to the
 * real account, which every user has from registration.
 */
export function DepositDialog({ open, onClose, coupon = null }: { open: boolean; onClose: () => void; coupon?: string | null }) {
    const { props } = usePage<SharedProps>();
    const t = useMessages(MESSAGES);
    const realAccount = props.realAccount;
    const [pending, setPending] = useState<Deposit | null | undefined>(undefined);

    useEffect(() => {
        if (!open) return;

        let active = true;
        setPending(undefined);
        api<{ data: Deposit[] }>('/deposits')
            .then(({ data }) => active && setPending(data.find((deposit) => deposit.status === 'pending' && deposit.pix_code !== null) ?? null))
            .catch(() => active && setPending(null));

        return () => {
            active = false;
        };
    }, [open]);

    return (
        <WalletDialog
            open={open}
            onClose={onClose}
            label={t('deposit')}
            icon={<Landmark size={19} aria-hidden="true" />}
            title={t('deposit')}
            subtitle={
                <>
                    {t('realAccount')}
                    {realAccount?.wallet ? t('balance') : ''}
                    {realAccount?.wallet && <Money cents={realAccount.wallet.available_cents} />}
                </>
            }
            footer={
                <>
                    <ShieldCheck size={14} className="shrink-0 text-up" aria-hidden="true" />
                    {t('footer')}
                </>
            }
        >
            {!realAccount ? null : pending === undefined ? (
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
                    limits={{ min: realAccount.deposit_limits.min_cents, max: realAccount.deposit_limits.max_cents }}
                    expiryMinutes={realAccount.deposit_limits.expiry_minutes}
                    askPhone={!realAccount.has_phone}
                    firstDeposit={!realAccount.has_document}
                    initialCoupon={coupon}
                />
            )}
        </WalletDialog>
    );
}
