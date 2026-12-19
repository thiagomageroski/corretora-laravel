import { FlaskConical, Landmark } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '@/lib/api';
import type { Environment, RealAccountState } from '@/lib/types';
import { useToasts } from '@/stores/toasts';
import { useWallet } from '@/stores/wallet';
import { defineMessages, useMessages } from '@/lib/i18n';

const MESSAGES = defineMessages({
    onReal: ['Você está na conta real', 'You are on the real account', 'Estás en la cuenta real'],
    onRealDetail: ['Operações e saldo com dinheiro de verdade.', 'Trades and balance with real money.', 'Operaciones y saldo con dinero real.'],
    onDemo: ['Você está na conta demo', 'You are on the demo account', 'Estás en la cuenta demo'],
    onDemoDetail: ['Saldo virtual para treinar, sem risco.', 'Virtual balance to practice, with no risk.', 'Saldo virtual para practicar, sin riesgo.'],
    switchFailed: ['Não foi possível trocar de conta.', 'Could not switch accounts.', 'No se pudo cambiar de cuenta.'],
    realTitle: ['Conta real: dinheiro de verdade', 'Real account: real money', 'Cuenta real: dinero de verdad'],
    realUnavailable: ['Conta real indisponível', 'Real account unavailable', 'Cuenta real no disponible'],
    demoTitle: ['Conta demo: dinheiro virtual', 'Demo account: virtual money', 'Cuenta demo: dinero virtual'],
    realShort: ['REAL', 'REAL', 'REAL'],
    realLong: ['CONTA REAL', 'REAL ACCOUNT', 'CUENTA REAL'],
    demoShort: ['DEMO', 'DEMO', 'DEMO'],
    demoLong: ['CONTA DEMO', 'DEMO ACCOUNT', 'CUENTA DEMO'],
    inUse: ['Conta em uso', 'Account in use', 'Cuenta en uso'],
});

/**
 * Chooses which account every page shows and trades on. The two balances never
 * mix: switching only changes what is displayed and where new orders go.
 */
export function AccountSwitch({ environment, realAccount, compact = false }: { environment: Environment; realAccount: RealAccountState | null; compact?: boolean }) {
    const select = useWallet((state) => state.select);
    const t = useMessages(MESSAGES);
    const push = useToasts((state) => state.push);
    const [switching, setSwitching] = useState(false);
    const realAvailable = realAccount?.wallet != null;

    const choose = async (target: Environment) => {
        if (target === environment || switching) return;

        setSwitching(true);

        try {
            await select(target);
            push(
                target === 'real' ? { tone: 'up', title: t('onReal'), detail: t('onRealDetail') } : { tone: 'up', title: t('onDemo'), detail: t('onDemoDetail') },
            );
        } catch (exception) {
            push({
                tone: 'down',
                title: exception instanceof ApiError ? exception.message : t('switchFailed'),
            });
        } finally {
            setSwitching(false);
        }
    };

    const option = (target: Environment) => {
        const active = environment === target;
        const isReal = target === 'real';
        const Icon = isReal ? Landmark : FlaskConical;
        const tone = isReal ? 'bg-real-soft text-real border-real/40' : 'bg-demo-soft text-demo border-demo/30';

        return (
            <button
                type="button"
                aria-pressed={active}
                disabled={switching || (isReal && !realAvailable)}
                title={isReal ? (realAvailable ? t('realTitle') : t('realUnavailable')) : t('demoTitle')}
                onClick={() => void choose(target)}
                className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 land:h-7 land:px-2 text-[11px] font-bold tracking-wide whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${active ? tone : 'border-transparent text-text-3 hover:text-text-1'}`}
            >
                <Icon size={13} aria-hidden="true" />
                {isReal ? (compact ? t('realShort') : t('realLong')) : compact ? t('demoShort') : t('demoLong')}
            </button>
        );
    };

    return (
        <div data-tour="account" className="flex items-center gap-0.5 rounded-xl border border-ink-800 bg-ink-950 p-0.5" role="group" aria-label={t('inUse')}>
            {option('demo')}
            {option('real')}
        </div>
    );
}
