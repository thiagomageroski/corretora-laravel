import { ArrowDown, ArrowUp } from 'lucide-react';
import { AssetIcon, DayList, StatusPill } from '@/components/ui';
import { dayKey, formatCents, formatClockTime, formatDateTime, formatPrice, formatSignedCents, providerName, RESULT_LABELS } from '@/lib/format';
import type { Position } from '@/lib/types';
import { defineMessages, translator } from '@/lib/i18n';

const MESSAGES = defineMessages({
    open: ['Aberta', 'Open', 'Abierta'],
    entry: ['Entrada', 'Entry', 'Entrada'],
    close: ['Encerramento', 'Close', 'Cierre'],
    stake: ['Valor', 'Amount', 'Monto'],
    noReferencePrice: ['Sem preço de referência no vencimento; valor devolvido.', 'No reference price at expiry; amount refunded.', 'Sin precio de referencia al vencimiento; monto devuelto.'],
});
const t = translator(MESSAGES);

function statusOf(position: Position): { label: string; tone: string } {
    if (position.result === null) return { label: t('open'), tone: 'text-info' };

    const tone = position.result === 'won' ? 'text-up' : position.result === 'lost' ? 'text-down' : 'text-text-3';

    return { label: RESULT_LABELS[position.result], tone };
}

/** From opening to expiry; the date is repeated only when the trade crossed midnight. */
function timeSpan({ opened_at, expires_at }: Position): string {
    const end = dayKey(opened_at) === dayKey(expires_at) ? formatClockTime(expires_at) : formatDateTime(expires_at);

    return `${formatClockTime(opened_at)} – ${end}`;
}

function Price({ label, price }: { label: string; price: string | null }) {
    return (
        <div className="flex gap-1.5 sm:justify-between sm:gap-3">
            <dt className="text-text-3">{label}</dt>
            <dd className="numeric text-text-1">{formatPrice(price)}</dd>
        </div>
    );
}

function TradeRow({ position }: { position: Position }) {
    const isCall = position.direction === 'call';
    const Direction = isCall ? ArrowUp : ArrowDown;
    const cents = position.result_cents;

    return (
        <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 px-4 py-3.5 transition-colors hover:bg-white/[0.018] sm:px-5 lg:grid-cols-[auto_minmax(0,1fr)_190px_100px_130px] lg:gap-x-5">
            <AssetIcon symbol={position.symbol} size={36} />

            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold text-text-1">
                    {position.symbol}
                    <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${isCall ? 'text-up' : 'text-down'}`}>
                        <Direction size={12} strokeWidth={3} aria-hidden="true" />
                        {isCall ? 'CALL' : 'PUT'}
                    </span>
                </div>
                <div className="mt-0.5 text-xs leading-relaxed text-text-3">
                    <span className="numeric">{timeSpan(position)}</span>
                    <span className="block sm:inline">
                        <span className="hidden sm:inline"> · </span>
                        {providerName(position.entry_source)}
                    </span>
                    {position.void_reason === 'no_reference_price' && <span className="block">{t('noReferencePrice')}</span>}
                </div>
            </div>

            <div className="text-right lg:order-last">
                <div className={`numeric text-[15px] font-semibold whitespace-nowrap ${cents === null || cents === 0 ? 'text-text-2' : cents > 0 ? 'text-up' : 'text-down'}`}>{cents === null ? '—' : formatSignedCents(cents)}</div>
                <div className="mt-0.5 text-xs whitespace-nowrap text-text-3">
                    {t('stake')} <span className="numeric text-text-2">{formatCents(position.stake_cents)}</span>
                </div>
            </div>

            <div className="col-start-2 col-end-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs lg:contents">
                <dl className="flex flex-wrap gap-x-3 gap-y-0.5 lg:block lg:space-y-0.5">
                    <Price label={t('entry')} price={position.entry_price} />
                    <Price label={t('close')} price={position.close_price} />
                </dl>
                <div className="lg:text-right">
                    <StatusPill {...statusOf(position)} />
                </div>
            </div>
        </li>
    );
}

/** Trades by the day they were opened, newest first, as the server recorded them. */
export function TradeList({ positions }: { positions: Position[] }) {
    return (
        <DayList items={positions} dateOf={(position) => position.opened_at} keyOf={(position) => position.id}>
            {(position) => <TradeRow position={position} />}
        </DayList>
    );
}
