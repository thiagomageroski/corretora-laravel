import { CalendarRange, Medal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatCents } from '@/lib/format';
import { api } from '@/lib/api';
import type { LeaderboardResponse } from '@/lib/types';
import { InitialsAvatar, PanelMessage, PanelSelect, PanelShell, PanelSkeleton, RankBadge } from './PanelShell';
import { defineMessages, useMessages } from '@/lib/i18n';

type Period = 'day' | 'week' | 'month';


/**
 * Who made the most with their operations in the period: net result of
 * settled real-account operations. Names are shortened, and anyone can hide
 * theirs in the account settings.
 */
const MESSAGES = defineMessages({
    titleDay: ['Líderes do dia', 'Today’s leaders', 'Líderes del día'],
    titleWeek: ['Líderes da semana', 'This week’s leaders', 'Líderes de la semana'],
    titleMonth: ['Líderes do mês', 'This month’s leaders', 'Líderes del mes'],
    nameDay: ['hoje', 'today', 'hoy'],
    nameWeek: ['nesta semana', 'this week', 'esta semana'],
    nameMonth: ['neste mês', 'this month', 'este mes'],
    period: ['Período', 'Period', 'Período'],
    today: ['Hoje', 'Today', 'Hoy'],
    thisWeek: ['Esta semana', 'This week', 'Esta semana'],
    thisMonth: ['Este mês', 'This month', 'Este mes'],
    loadFailed: ['Não foi possível carregar o ranking.', 'Could not load the ranking.', 'No se pudo cargar el ranking.'],
    checkConnection: ['Verifique sua conexão e tente de novo.', 'Check your connection and try again.', 'Revisa tu conexión e inténtalo de nuevo.'],
    noPositive: ['Você ainda não teve resultado positivo {period}.', 'You have not had a positive result {period} yet.', 'Aún no tuviste resultado positivo {period}.'],
    empty: ['Ranking vazio por enquanto', 'Ranking empty for now', 'Ranking vacío por ahora'],
    emptyHint: ['Ninguém fechou o período no positivo na conta real ainda.', 'Nobody has closed the period in profit on a real account yet.', 'Nadie cerró el período en positivo en la cuenta real todavía.'],
    tradeOne: ['operação', 'trade', 'operación'],
    tradeMany: ['operações', 'trades', 'operaciones'],
    footnote: [
        'Resultado líquido das operações na conta real encerradas {period} (horário de Brasília). Torneios têm ranking próprio. Para não aparecer com seu nome, desligue em Conta › Notificações.',
        'Net result of real-account trades closed {period} (Brasília time). Tournaments have their own ranking. To hide your name, turn it off in Account › Notifications.',
        'Resultado neto de las operaciones en la cuenta real cerradas {period} (hora de Brasilia). Los torneos tienen ranking propio. Para no aparecer con tu nombre, desactívalo en Cuenta › Notificaciones.',
    ],
});

export function LeaderboardPanel() {
    const t = useMessages(MESSAGES);
    const PERIOD_TITLES: Record<Period, string> = { day: t('titleDay'), week: t('titleWeek'), month: t('titleMonth') };
    const PERIOD_NAMES: Record<Period, string> = { day: t('nameDay'), week: t('nameWeek'), month: t('nameMonth') };
    const [period, setPeriod] = useState<Period>('week');
    const [board, setBoard] = useState<LeaderboardResponse | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        const load = () =>
            api<LeaderboardResponse>(`/leaderboard?period=${period}&account=real`)
                .then((data) => {
                    if (!active) return;

                    setBoard(data);
                    setFailed(false);
                })
                .catch(() => active && setFailed(true));

        setBoard(null);
        void load();
        const timer = window.setInterval(() => void load(), 60_000);

        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [period]);

    const me = board?.me;

    return (
        <PanelShell
            title={PERIOD_TITLES[period]}
            toolbar={
                <PanelSelect
                    label={t('period')}
                    icon={<CalendarRange size={15} aria-hidden="true" />}
                    value={period}
                    onChange={setPeriod}
                    options={[
                        { value: 'day', label: t('today') },
                        { value: 'week', label: t('thisWeek') },
                        { value: 'month', label: t('thisMonth') },
                    ]}
                />
            }
        >
            {failed ? (
                <PanelMessage title={t('loadFailed')}>{t('checkConnection')}</PanelMessage>
            ) : board === null ? (
                <PanelSkeleton rows={8} />
            ) : (
                <>
                    {me && (
                        <div className="border-b border-ink-800 bg-accent/[0.05] px-3 py-3">
                            <div className="flex items-center gap-2.5">
                                <RankBadge rank={me.rank} />
                                <InitialsAvatar initials={me.initials} highlight />
                                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-accent">{me.name}</span>
                                <span className={`numeric shrink-0 text-[13px] font-semibold ${me.profit_cents > 0 ? 'text-up' : me.profit_cents < 0 ? 'text-down' : 'text-text-2'}`}>
                                    {me.profit_cents < 0 ? '−' : ''}
                                    {formatCents(Math.abs(me.profit_cents))}
                                </span>
                            </div>
                            {me.rank === null && <p className="mt-1.5 text-center text-[11.5px] text-text-3">{t('noPositive', { period: PERIOD_NAMES[period] })}</p>}
                        </div>
                    )}

                    {board.leaders.length === 0 ? (
                        <PanelMessage icon={<Medal size={20} aria-hidden="true" />} title={t('empty')}>
                            {t('emptyHint')}
                        </PanelMessage>
                    ) : (
                        <ol>
                            {board.leaders.map((row) => (
                                <li key={row.rank} className={`flex items-center gap-2.5 border-b border-ink-800 px-3 py-2.5 ${row.is_me ? 'bg-accent/[0.06]' : ''}`}>
                                    <RankBadge rank={row.rank} />
                                    <InitialsAvatar initials={row.initials} highlight={row.is_me} />
                                    <span className="min-w-0 flex-1 leading-tight">
                                        <span className="block truncate text-[13px] font-semibold">{row.name}</span>
                                        <span className="numeric block text-[10.5px] text-text-3">
                                            {row.trades} {row.trades === 1 ? t('tradeOne') : t('tradeMany')}
                                        </span>
                                    </span>
                                    <span className="numeric shrink-0 text-[13px] font-semibold text-up">+{formatCents(row.profit_cents)}</span>
                                </li>
                            ))}
                        </ol>
                    )}

                    <p className="px-3 py-3 text-[10.5px] leading-relaxed text-text-3">
                        {t('footnote', { period: PERIOD_NAMES[period] })}
                    </p>
                </>
            )}
        </PanelShell>
    );
}
