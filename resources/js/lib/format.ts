import { activeIntl, pick, type Entry } from '@/lib/i18n';

/**
 * Amounts stay in the Brazilian format in every language: the platform trades in
 * reais, and the amount fields parse what they show. Dates and words follow the
 * language picked in the header.
 */
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

let displayTimezone: string | undefined;

/**
 * Applies the account's timezone preference to every date on screen.
 */
export function setDisplayTimezone(timezone: string): void {
    displayTimezone = timezone === 'auto' ? undefined : timezone;
}

/**
 * Labels that read in the active language whenever they are looked up, so they
 * can be used like a plain map ("RESULT_LABELS[result]", "Object.values(...)").
 */
function localizedLabels(entries: Record<string, Entry>): Readonly<Record<string, string>> {
    const labels: Record<string, string> = {};

    for (const [code, entry] of Object.entries(entries)) {
        Object.defineProperty(labels, code, { enumerable: true, get: () => pick(entry) });
    }

    return labels;
}

export function formatCents(cents: number): string {
    return money.format(cents / 100);
}

export function formatSignedCents(cents: number): string {
    return `${cents > 0 ? '+' : ''}${formatCents(cents)}`;
}

export function priceDecimals(price: number): number {
    const magnitude = Math.abs(price);

    if (magnitude >= 1000) return 2;
    if (magnitude >= 100) return 4;
    // Currency pairs move in the fifth decimal, and a contract can be won or lost by it.
    if (magnitude >= 1) return 5;
    if (magnitude >= 0.01) return 6;

    return 8;
}

export function formatPrice(price: string | number | null | undefined): string {
    if (price === null || price === undefined) return '—';

    const value = Number(price);

    if (!Number.isFinite(value)) return '—';

    const decimals = priceDecimals(value);

    return value.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function formatPercent(value: number | null | undefined): string {
    if (value === null || value === undefined) return '—';

    return `${value > 0 ? '+' : ''}${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

export function changePercent(price: string | number, open: string | number | null | undefined): number | null {
    const base = Number(open);

    return base > 0 ? ((Number(price) - base) / base) * 100 : null;
}

export function formatDateTime(iso: string | null | undefined): string {
    if (!iso) return '—';

    return new Date(iso).toLocaleString(activeIntl(), { dateStyle: 'short', timeStyle: 'medium', timeZone: displayTimezone });
}

export function formatChartTime(unixSeconds: number): string {
    return new Date(unixSeconds * 1000).toLocaleString(activeIntl(), { dateStyle: 'short', timeStyle: 'medium', timeZone: displayTimezone });
}

export function formatClock(date: Date): string {
    return date.toLocaleTimeString(activeIntl(), { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short', timeZone: displayTimezone });
}

export function formatDuration(seconds: number): string {
    return seconds < 3600 ? `${seconds / 60} min` : `${seconds / 3600} h`;
}

export function formatCountdown(milliseconds: number): string {
    const total = Math.max(0, Math.ceil(milliseconds / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = String(total % 60).padStart(2, '0');

    return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${String(minutes).padStart(2, '0')}:${seconds}`;
}

export function potentialProfitCents(stakeCents: number, payoutBps: number): number {
    return Math.floor((stakeCents * payoutBps) / 10_000);
}

/**
 * Win rate needed to break even over many equal contracts at this payout.
 */
export function breakEvenRate(payoutBps: number): number {
    return (1 / (1 + payoutBps / 10_000)) * 100;
}

/**
 * Axis labels in the display timezone. Tick mark types follow Lightweight
 * Charts: 0 year, 1 month, 2 day of month, 3 time, 4 time with seconds.
 */
export function formatTickMark(time: unknown, tickMarkType: number): string {
    const date = new Date((time as number) * 1000);
    const timeZone = displayTimezone;
    const locale = activeIntl();

    if (tickMarkType === 0) return date.toLocaleDateString(locale, { year: 'numeric', timeZone });
    if (tickMarkType === 1) return date.toLocaleDateString(locale, { month: 'short', timeZone }).replace('.', '');
    if (tickMarkType === 2) return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', timeZone });
    if (tickMarkType === 4) return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone });

    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone });
}

const PROVIDER_NAMES: Record<string, string> = { binance: 'Binance', twelvedata: 'Twelve Data', forexlab: 'Forex Lab', reaforex: 'Reaforex OTC' };

/** Lowercase without slashes, spaces or parentheses: "EUR/USD (OTC)" gives "eurusdotc". */
function compactSymbol(value: string): string {
    return value.toLowerCase().replace(/[/\s()]/g, '');
}

/** Whether an asset matches a search; "eurusd" finds EUR/USD and EUR/USD (OTC). */
export function matchesAssetSearch(asset: { symbol: string; name: string }, search: string): boolean {
    const term = search.trim().toLowerCase();
    const compact = compactSymbol(term);

    return asset.symbol.toLowerCase().includes(term) || asset.name.toLowerCase().includes(term) || (compact !== '' && compactSymbol(asset.symbol).includes(compact));
}

/** The two currencies of a pair, without the OTC mark: "EUR/USD (OTC)" gives EUR and USD. */
export function pairCurrencies(symbol: string): string[] {
    return symbol.replace(/ \(OTC\)$/, '').split('/');
}

export function providerName(code: string): string {
    return PROVIDER_NAMES[code] ?? code;
}

export function providerLabel(asset: { provider: string | null; provider_configured: boolean }): string {
    if (!asset.provider) return pick(['Não configurada', 'Not configured', 'No configurada']);

    const name = providerName(asset.provider);

    return asset.provider_configured ? name : pick(['{name} (sem chave)', '{name} (no key)', '{name} (sin clave)'], { name });
}

/**
 * Where the price sits inside its 24-hour range, from 0 to 100.
 */
export function rangePosition(price: string | number | null | undefined, low: string | null | undefined, high: string | null | undefined): number | null {
    const [value, floor, ceiling] = [Number(price), Number(low), Number(high)];

    if (price === null || price === undefined || !low || !high || !(ceiling > floor)) return null;

    return Math.min(100, Math.max(0, ((value - floor) / (ceiling - floor)) * 100));
}

export const RESULT_LABELS = localizedLabels({
    won: ['Positivo', 'Win', 'Positivo'],
    lost: ['Negativo', 'Loss', 'Negativo'],
    neutral: ['Neutro', 'Neutral', 'Neutro'],
    voided: ['Anulada', 'Voided', 'Anulada'],
});

export const ENTRY_LABELS = localizedLabels({
    demo_grant: ['Saldo virtual inicial', 'Initial virtual balance', 'Saldo virtual inicial'],
    demo_reset: ['Reinício do saldo', 'Balance reset', 'Reinicio del saldo'],
    position_reserve: ['Reserva de operação', 'Trade reserve', 'Reserva de operación'],
    position_settlement: ['Liquidação de operação', 'Trade settlement', 'Liquidación de operación'],
    deposit_credit: ['Depósito PIX', 'PIX deposit', 'Depósito PIX'],
    deposit_reversal: ['Estorno de depósito', 'Deposit reversal', 'Reversión de depósito'],
    withdrawal_reserve: ['Saque solicitado', 'Withdrawal requested', 'Retiro solicitado'],
    withdrawal_payout: ['Saque enviado', 'Withdrawal sent', 'Retiro enviado'],
    withdrawal_release: ['Saque devolvido', 'Withdrawal returned', 'Retiro devuelto'],
    admin_adjustment: ['Ajuste administrativo', 'Administrative adjustment', 'Ajuste administrativo'],
    tournament_grant: ['Saldo inicial do torneio', 'Tournament starting balance', 'Saldo inicial del torneo'],
    tournament_fee: ['Inscrição em torneio', 'Tournament entry fee', 'Inscripción en torneo'],
    tournament_refund: ['Devolução de inscrição em torneio', 'Tournament entry refund', 'Devolución de inscripción en torneo'],
    tournament_prize: ['Prêmio de torneio', 'Tournament prize', 'Premio de torneo'],
    bonus_credit: ['Bônus de depósito', 'Deposit bonus', 'Bono de depósito'],
    bonus_forfeit: ['Bônus cancelado', 'Bonus cancelled', 'Bono cancelado'],
});

export const CATEGORY_LABELS = localizedLabels({
    forex: ['Pares de moedas', 'Currency pairs', 'Pares de divisas'],
    crypto: ['Criptoativos', 'Crypto assets', 'Criptoactivos'],
    stocks: ['Empresas globais', 'Global companies', 'Empresas globales'],
    indices: ['Bolsas mundiais', 'World indices', 'Bolsas mundiales'],
    commodities: ['Metais, energia e agro', 'Metals, energy and agriculture', 'Metales, energía y agro'],
    etfs: ['Fundos negociados', 'Exchange-traded funds', 'Fondos cotizados'],
});

/** Hour and minute, for lists of operations and events. */
export function formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString(activeIntl(), { hour: '2-digit', minute: '2-digit', timeZone: displayTimezone });
}

/** Hour, minute and second, for the exact moment of a trade. */
export function formatClockTime(iso: string): string {
    return new Date(iso).toLocaleTimeString(activeIntl(), { timeStyle: 'medium', timeZone: displayTimezone });
}

/** Day and short month, as in "10 set". */
export function formatDayMonth(iso: string): string {
    return new Date(iso).toLocaleDateString(activeIntl(), { day: '2-digit', month: 'short', timeZone: displayTimezone }).replace('.', '').replace(' de ', ' ');
}

/** Day, short month and year, as in "21 dez 2026". */
export function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(activeIntl(), { day: '2-digit', month: 'short', year: 'numeric', timeZone: displayTimezone }).replace(/\./g, '').replace(/ de /g, ' ');
}

/** A calendar day such as "2026-12-21", which belongs to no time zone, as in "21 dez 2026". */
export function formatCalendarDay(day: string): string {
    return new Date(`${day}T12:00:00Z`).toLocaleDateString(activeIntl(), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/\./g, '').replace(/ de /g, ' ');
}

/** Days, hours or minutes left, for tournaments and coupons. */
export function formatTimeLeft(milliseconds: number): string {
    const minutes = Math.max(0, Math.floor(milliseconds / 60_000));

    if (minutes >= 2 * 24 * 60) return pick(['{days} dias', '{days} days', '{days} días'], { days: Math.floor(minutes / (24 * 60)) });
    if (minutes >= 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;

    return formatCountdown(milliseconds);
}

/** The calendar day of a moment in the display time zone, as "2026-12-11". */
export function dayKey(iso: string | Date): string {
    return new Date(iso).toLocaleDateString('en-CA', { timeZone: displayTimezone });
}

/** Weekday, day and month, as in "sexta-feira, 11 de dezembro". */
export function formatWeekday(iso: string): string {
    return new Date(iso).toLocaleDateString(activeIntl(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: displayTimezone });
}
