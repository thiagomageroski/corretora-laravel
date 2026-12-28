import { useMemo, useState } from 'react';
import { ApiError, api, newIdempotencyKey } from '@/lib/api';
import { formatCents, potentialProfitCents } from '@/lib/format';
import type { Asset, Position, TradingRules, WalletSummary } from '@/lib/types';
import { usePreferences } from '@/stores/preferences';
import { useTicket } from '@/stores/ticket';
import { defineMessages, translator } from '@/lib/i18n';

export type Direction = 'call' | 'put';

const MESSAGES = defineMessages({
    noProvider: ['Este ativo ainda não tem provedor de dados configurado.', 'This asset has no data provider configured yet.', 'Este activo aún no tiene proveedor de datos configurado.'],
    providerKey: ['O provedor deste ativo precisa de uma chave de API.', 'This asset’s provider needs an API key.', 'El proveedor de este activo necesita una clave de API.'],
    viewOnly: [
        'Disponível só para visualização: este provedor não oferece preço de encerramento com precisão de segundos.',
        'View only: this provider does not offer closing prices accurate to the second.',
        'Solo para visualización: este proveedor no ofrece precio de cierre con precisión de segundos.',
    ],
    demoOnly: ['Este ativo está disponível só na conta demo.', 'This asset is available on the demo account only.', 'Este activo está disponible solo en la cuenta demo.'],
    simulatedDemoOnly: ['Par OTC: disponível só na conta demo.', 'OTC pair: available on the demo account only.', 'Par OTC: disponible solo en la cuenta demo.'],
    marketClosed: ['Mercado fechado. Horário: {hours}.', 'Market closed. Hours: {hours}.', 'Mercado cerrado. Horario: {hours}.'],
    waitingQuote: ['Aguardando cotação recente do provedor.', 'Waiting for a recent quote from the provider.', 'Esperando una cotización reciente del proveedor.'],
    minimum: ['Mínimo de {amount}.', 'Minimum of {amount}.', 'Mínimo de {amount}.'],
    maximum: ['Máximo de {amount}.', 'Maximum of {amount}.', 'Máximo de {amount}.'],
    realShort: ['Saldo real insuficiente', 'Insufficient real balance', 'Saldo real insuficiente'],
    demoShort: ['Saldo demo insuficiente', 'Insufficient demo balance', 'Saldo demo insuficiente'],
    openFailed: ['Não foi possível abrir a operação.', 'Could not open the trade.', 'No se pudo abrir la operación.'],
});
const t = translator(MESSAGES);

function blockedReason(asset: Asset, isReal: boolean, hasFreshQuote: boolean): string | null {
    if (!asset.provider) return t('noProvider');
    if (!asset.provider_configured) return t('providerKey');
    if (!asset.tradable) return t('viewOnly');
    if (isReal && !asset.real_money_allowed) return asset.simulated ? t('simulatedDemoOnly') : t('demoOnly');
    if (!asset.market_open) return t('marketClosed', { hours: asset.session_label });
    if (!hasFreshQuote) return t('waitingQuote');

    return null;
}

/**
 * The state behind both ticket layouts, so desktop and mobile share one order.
 * The server still validates everything and decides prices.
 */
export function useTradeTicket({ asset, wallet, rules, hasFreshQuote, onOpened }: { asset: Asset; wallet: WalletSummary; rules: TradingRules; hasFreshQuote: boolean; onOpened: (position: Position) => void }) {
    const preferences = usePreferences((state) => state.preferences);
    const [amount, setAmount] = useState((preferences.default_stake_cents / 100).toString());
    const sharedDuration = useTicket((state) => state.durationSeconds);
    const setDuration = useTicket((state) => state.setDurationSeconds);
    const fallbackDuration = rules.durations_seconds.includes(preferences.default_duration_seconds) ? preferences.default_duration_seconds : rules.durations_seconds[0];
    const duration = sharedDuration !== null && rules.durations_seconds.includes(sharedDuration) ? sharedDuration : fallbackDuration;
    const [submitting, setSubmitting] = useState<Direction | null>(null);
    const [pendingConfirmation, setPendingConfirmation] = useState<Direction | null>(null);
    const [error, setError] = useState<string | null>(null);
    /** Set when the person tries to trade more than they have; the warning waits for that attempt. */
    const [triedWithoutBalance, setTriedWithoutBalance] = useState(false);

    const stakeCents = useMemo(() => {
        const value = Math.round(Number(amount.replace(',', '.')) * 100);

        return Number.isFinite(value) ? value : 0;
    }, [amount]);

    /** Typing mistakes, shown as soon as they happen. */
    const stakeError = stakeCents < rules.min_stake_cents ? t('minimum', { amount: formatCents(rules.min_stake_cents) }) : stakeCents > rules.max_stake_cents ? t('maximum', { amount: formatCents(rules.max_stake_cents) }) : null;
    const isReal = wallet.environment === 'real';
    const missingCents = Math.max(0, stakeCents - wallet.available_cents);
    const shortfall = triedWithoutBalance && stakeError === null && missingCents > 0 ? { title: isReal ? t('realShort') : t('demoShort'), missing: formatCents(missingCents), available: formatCents(wallet.available_cents) } : null;

    const blocked = blockedReason(asset, isReal, hasFreshQuote);

    const send = async (direction: Direction) => {
        setPendingConfirmation(null);
        setSubmitting(direction);
        setError(null);

        try {
            const { data } = await api<{ data: Position }>('/positions', {
                method: 'POST',
                body: { asset_id: asset.id, direction, stake_cents: stakeCents, duration_seconds: duration, idempotency_key: newIdempotencyKey(), environment: wallet.environment ?? 'demo' },
            });
            onOpened(data);
        } catch (exception) {
            setError(exception instanceof ApiError ? exception.message : t('openFailed'));
        } finally {
            setSubmitting(null);
        }
    };

    const attempt = (direction: Direction) => {
        if (missingCents > 0) {
            setError(null);
            setTriedWithoutBalance(true);

            return;
        }

        setTriedWithoutBalance(false);

        if (preferences.confirm_before_trade) {
            setPendingConfirmation(direction);
        } else {
            void send(direction);
        }
    };

    const nudgeAmount = (deltaCents: number) => {
        const next = Math.min(rules.max_stake_cents, Math.max(rules.min_stake_cents, stakeCents + deltaCents));
        setAmount((next / 100).toString());
    };

    return {
        amount,
        setAmount,
        duration,
        setDuration,
        stakeCents,
        stakeError,
        blocked,
        error,
        submitting,
        pendingConfirmation,
        cancelConfirmation: () => setPendingConfirmation(null),
        confirm: () => (pendingConfirmation ? void send(pendingConfirmation) : undefined),
        isReal,
        shortfall,
        // A missing balance does not disable the buttons: pressing them is what explains it.
        disabled: blocked !== null || stakeError !== null || submitting !== null,
        profitCents: potentialProfitCents(stakeCents, asset.payout_rate_bps),
        nudgeAmount,
        open: attempt,
    };
}

export type TradeTicket = ReturnType<typeof useTradeTicket>;
