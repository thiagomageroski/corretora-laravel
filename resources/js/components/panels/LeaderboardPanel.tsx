import { usePage } from '@inertiajs/react';
import { CalendarRange, Medal, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatCents } from '@/lib/format';
import { api } from '@/lib/api';
import type { LeaderboardResponse, SharedProps } from '@/lib/types';
import { InitialsAvatar, PanelMessage, PanelSelect, PanelShell, PanelSkeleton, RankBadge } from './PanelShell';

type Period = 'day' | 'week' | 'month';
type Account = 'real' | 'demo';

const PERIOD_TITLES: Record<Period, string> = { day: 'Líderes do dia', week: 'Líderes da semana', month: 'Líderes do mês' };
const PERIOD_NAMES: Record<Period, string> = { day: 'hoje', week: 'nesta semana', month: 'neste mês' };

/**
 * Who made the most with their operations in the period: net result of
 * settled operations, real or demo. Names are shortened, and anyone can hide
 * theirs in the account settings.
 */
export function LeaderboardPanel() {
    const { props } = usePage<SharedProps>();
    const [period, setPeriod] = useState<Period>('week');
    const [account, setAccount] = useState<Account>(props.environment === 'demo' ? 'demo' : 'real');
    const [board, setBoard] = useState<LeaderboardResponse | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        const load = () =>
            api<LeaderboardResponse>(`/leaderboard?period=${period}&account=${account}`)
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
    }, [period, account]);

    const me = board?.me;

    return (
        <PanelShell
            title={PERIOD_TITLES[period]}
            toolbar={
                <div className="flex flex-col gap-2">
                    <PanelSelect
                        label="Período"
                        icon={<CalendarRange size={15} aria-hidden="true" />}
                        value={period}
                        onChange={setPeriod}
                        options={[
                            { value: 'day', label: 'Hoje' },
                            { value: 'week', label: 'Esta semana' },
                            { value: 'month', label: 'Este mês' },
                        ]}
                    />
                    <PanelSelect
                        label="Conta"
                        icon={<Wallet size={15} aria-hidden="true" />}
                        value={account}
                        onChange={setAccount}
                        options={[
                            { value: 'real', label: 'Conta real' },
                            { value: 'demo', label: 'Conta demo' },
                        ]}
                    />
                </div>
            }
        >
            {failed ? (
                <PanelMessage title="Não foi possível carregar o ranking.">Verifique sua conexão e tente de novo.</PanelMessage>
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
                            {me.rank === null && <p className="mt-1.5 text-center text-[11.5px] text-text-3">Você ainda não teve resultado positivo {PERIOD_NAMES[period]}.</p>}
                        </div>
                    )}

                    {board.leaders.length === 0 ? (
                        <PanelMessage icon={<Medal size={20} aria-hidden="true" />} title="Ranking vazio por enquanto">
                            Ninguém fechou o período no positivo {account === 'real' ? 'na conta real' : 'na conta demo'} ainda.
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
                                            {row.trades} {row.trades === 1 ? 'operação' : 'operações'}
                                        </span>
                                    </span>
                                    <span className="numeric shrink-0 text-[13px] font-semibold text-up">+{formatCents(row.profit_cents)}</span>
                                </li>
                            ))}
                        </ol>
                    )}

                    <p className="px-3 py-3 text-[10.5px] leading-relaxed text-text-3">
                        Resultado líquido das operações encerradas {PERIOD_NAMES[period]} (horário de Brasília). Torneios têm ranking próprio. Para não aparecer com seu nome, desligue em Conta › Notificações.
                    </p>
                </>
            )}
        </PanelShell>
    );
}
