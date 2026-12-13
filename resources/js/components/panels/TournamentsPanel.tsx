import { router, usePage } from '@inertiajs/react';
import { ArrowDownToLine, CalendarClock, ChevronRight, ShieldAlert, Trophy, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import { formatCents, formatDateTime, formatSignedCents, formatTimeLeft } from '@/lib/format';
import type { SharedProps, Tournament, TournamentDetail, TournamentStatus } from '@/lib/types';
import { openDeposit } from '@/stores/sidePanel';
import { useToasts } from '@/stores/toasts';
import { InitialsAvatar, PanelMessage, PanelSelect, PanelShell, PanelSkeleton, RankBadge } from './PanelShell';

const STATUS: Record<TournamentStatus, { label: string; tone: string }> = {
    upcoming: { label: 'Em breve', tone: 'bg-info/15 text-info' },
    running: { label: 'Ao vivo', tone: 'bg-up text-ink-950' },
    closing: { label: 'Apurando', tone: 'bg-demo-soft text-demo' },
    finished: { label: 'Concluído', tone: 'bg-ink-700 text-text-2' },
    canceled: { label: 'Cancelado', tone: 'bg-down-soft text-down' },
};

type View = 'open' | 'finished';

function useNow(intervalMs = 1_000): number {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), intervalMs);

        return () => window.clearInterval(timer);
    }, [intervalMs]);

    return now;
}

function timing(tournament: Tournament, now: number): string {
    if (tournament.status === 'upcoming') return `Começa em ${formatTimeLeft(new Date(tournament.starts_at).getTime() - now)}`;
    if (tournament.status === 'running') return `Termina em ${formatTimeLeft(new Date(tournament.ends_at).getTime() - now)}`;
    if (tournament.status === 'closing') return 'Aguardando as últimas operações';
    if (tournament.status === 'canceled') return 'Inscrições devolvidas';

    return `Encerrado em ${formatDateTime(tournament.ends_at)}`;
}

function TournamentCard({ tournament, now, onOpen }: { tournament: Tournament; now: number; onOpen: () => void }) {
    const status = STATUS[tournament.status];

    return (
        <button type="button" onClick={onOpen} className="group relative w-full overflow-hidden rounded-xl border border-ink-700 bg-gradient-to-br from-ink-800 via-ink-850 to-ink-900 p-3.5 text-left transition-colors hover:border-ink-600">
            <Trophy size={92} strokeWidth={1.2} className="pointer-events-none absolute -right-4 -bottom-5 text-accent/[0.09] transition-transform duration-500 group-hover:-rotate-6" aria-hidden="true" />
            <div className="relative flex items-start justify-between gap-2">
                <h3 className="text-[16px] leading-tight font-bold">{tournament.title}</h3>
                {tournament.joined && <span className="shrink-0 rounded-md bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent uppercase">Inscrito</span>}
            </div>
            <span className={`relative mt-2 inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${status.tone}`}>{status.label}</span>
            <dl className="relative mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
                <div>
                    <dt className="text-[11px] text-text-3">Total de prêmios</dt>
                    <dd className="numeric text-[20px] leading-tight font-semibold">{formatCents(tournament.prize_pool_cents)}</dd>
                </div>
                <div>
                    <dt className="text-[11px] text-text-3">Participação</dt>
                    <dd className="numeric text-[20px] leading-tight font-semibold">{tournament.entry_fee_cents > 0 ? formatCents(tournament.entry_fee_cents) : 'Grátis'}</dd>
                </div>
                <div>
                    <dt className="text-[11px] text-text-3">Participantes</dt>
                    <dd className="numeric text-[16px] leading-tight font-semibold">
                        {tournament.participants}
                        {tournament.max_participants ? <span className="text-[12px] text-text-3"> / {tournament.max_participants}</span> : null}
                    </dd>
                </div>
                {tournament.min_balance_cents > 0 ? (
                    <div>
                        <dt className="text-[11px] text-text-3">Saldo mínimo</dt>
                        <dd className="numeric text-[13px] leading-tight font-semibold">{formatCents(tournament.min_balance_cents)}</dd>
                    </div>
                ) : (
                    <div>
                        <dt className="text-[11px] text-text-3">Conta</dt>
                        <dd className="text-[13px] leading-tight font-semibold text-real">Real</dd>
                    </div>
                )}
            </dl>
            <div className="relative mt-3 flex items-center gap-1.5 text-[11px] text-text-2">
                <CalendarClock size={13} className="text-text-3" aria-hidden="true" />
                {timing(tournament, now)}
                <span className="ml-auto inline-flex items-center gap-0.5 font-semibold text-up">
                    Acessar torneio
                    <ChevronRight size={13} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
            </div>
        </button>
    );
}

function Detail({ id }: { id: number }) {
    const { props } = usePage<SharedProps>();
    const push = useToasts((state) => state.push);
    const now = useNow();
    const [detail, setDetail] = useState<TournamentDetail | null>(null);
    const [failed, setFailed] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [joining, setJoining] = useState(false);
    const [shortfall, setShortfall] = useState(false);

    const load = useCallback(() => {
        api<{ data: TournamentDetail }>(`/tournaments/${id}`)
            .then(({ data }) => setDetail(data))
            .catch(() => setFailed(true));
    }, [id]);

    useEffect(() => {
        load();
        const timer = window.setInterval(load, 10_000);

        return () => window.clearInterval(timer);
    }, [load]);

    // Tournaments count real trades: choose the real account and go to the chart in one step.
    const tradeReal = async () => {
        try {
            await api('/wallet/environment', { method: 'PUT', body: { environment: 'real' } });
            router.visit('/negociar', { preserveState: false });
        } catch (exception) {
            push({ tone: 'down', title: exception instanceof ApiError ? exception.message : 'Não foi possível trocar de conta.' });
        }
    };

    const join = async () => {
        setJoining(true);

        try {
            await api(`/tournaments/${id}/join`, { method: 'POST' });
            setConfirming(false);
            push({ tone: 'up', title: 'Inscrição confirmada', detail: 'A partir de agora, suas operações na conta real contam para o ranking.' });
            load();
        } catch (exception) {
            if (exception instanceof ApiError && exception.code === 'below_min_balance') {
                setConfirming(false);
                setShortfall(true);
                load();

                return;
            }

            push({ tone: 'down', title: exception instanceof ApiError ? exception.message : 'Não foi possível fazer a inscrição.' });
        } finally {
            setJoining(false);
        }
    };

    if (failed) return <PanelMessage title="Não foi possível carregar o torneio.">Verifique sua conexão e tente de novo.</PanelMessage>;
    if (!detail) return <PanelSkeleton rows={6} />;

    const status = STATUS[detail.status];
    const canJoin = !detail.joined && (detail.status === 'upcoming' || detail.status === 'running');
    const full = detail.max_participants !== null && detail.participants >= detail.max_participants;
    const needsReal = !props.realAccount?.opened;
    const onReal = props.environment === 'real';
    const missingCents = Math.max(0, detail.min_balance_cents - (detail.real_balance_cents ?? 0));
    const deposit = () => {
        setShortfall(false);
        openDeposit();
    };

    return (
        <div className="flex flex-col">
            <div className="border-b border-ink-800 p-3">
                <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${status.tone}`}>{status.label}</span>
                    <span className="numeric text-[11px] text-text-2">{timing(detail, now)}</span>
                </div>
                {detail.description && <p className="mt-2 text-xs leading-relaxed text-text-2">{detail.description}</p>}
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {[
                        ['Prêmios', formatCents(detail.prize_pool_cents)],
                        ['Participação', detail.entry_fee_cents > 0 ? formatCents(detail.entry_fee_cents) : 'Grátis'],
                        ['Inscritos', `${detail.participants}${detail.max_participants ? `/${detail.max_participants}` : ''}`],
                    ].map(([label, value]) => (
                        <div key={label} className="rounded-lg bg-ink-850 px-1.5 py-2">
                            <dt className="text-[10px] text-text-3 uppercase">{label}</dt>
                            <dd className="numeric mt-0.5 text-[13px] font-semibold">{value}</dd>
                        </div>
                    ))}
                </dl>
                {detail.min_balance_cents > 0 && (
                    <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-text-2">
                        <ShieldAlert size={13} className="shrink-0 text-text-3" aria-hidden="true" />
                        Requisito: ter <strong className="numeric font-semibold text-text-1">{formatCents(detail.min_balance_cents)}</strong> de saldo real na conta para participar.
                    </p>
                )}

                {detail.me && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-accent/30 bg-accent/[0.06] px-3 py-2.5">
                        <div>
                            <div className="text-[10px] font-bold tracking-wide text-accent uppercase">Sua posição</div>
                            <div className="numeric text-[18px] leading-tight font-semibold">{detail.me.rank}º</div>
                        </div>
                        <div className="text-right">
                            <div className="text-[10px] text-text-3 uppercase">{detail.status === 'finished' ? 'Lucro final' : 'Lucro no torneio'}</div>
                            <div className={`numeric text-[15px] font-semibold ${detail.me.profit_cents > 0 ? 'text-up' : detail.me.profit_cents < 0 ? 'text-down' : ''}`}>{formatSignedCents(detail.me.profit_cents)}</div>
                            {detail.me.trades !== null && (
                                <div className="numeric text-[11px] text-text-3">
                                    {detail.me.trades} {detail.me.trades === 1 ? 'operação' : 'operações'}
                                </div>
                            )}
                            {detail.me.prize_cents > 0 && <div className="numeric text-[11px] font-semibold text-up">Prêmio {formatCents(detail.me.prize_cents)}</div>}
                        </div>
                    </div>
                )}

                <div className="mt-3">
                    {canJoin ? (
                        <>
                            <button type="button" className="btn btn-primary w-full" disabled={full || needsReal} onClick={() => (missingCents > 0 ? setShortfall(true) : setConfirming(true))}>
                                {full ? 'Vagas esgotadas' : detail.entry_fee_cents > 0 ? `Participar por ${formatCents(detail.entry_fee_cents)}` : 'Participar grátis'}
                            </button>
                            {needsReal && <p className="mt-1.5 text-center text-[11px] text-text-3">Para participar, abra sua conta real: o torneio conta as operações com dinheiro real.</p>}
                        </>
                    ) : detail.joined && !onReal && (detail.status === 'running' || detail.status === 'upcoming') ? (
                        <button type="button" className="btn btn-primary w-full" onClick={() => void tradeReal()}>
                            Operar na conta real
                        </button>
                    ) : null}
                </div>
            </div>

            {detail.prizes.length > 0 && (
                <div className="border-b border-ink-800 p-3">
                    <div className="mb-2 text-[11px] font-bold tracking-wide text-text-3 uppercase">Premiação</div>
                    <ol className="grid grid-cols-2 gap-1.5">
                        {detail.prizes.map((prize, index) => (
                            <li key={index} className="flex items-center justify-between rounded-lg bg-ink-850 px-2.5 py-1.5 text-[12px]">
                                <span className="text-text-2">{index + 1}º lugar</span>
                                <span className="numeric font-semibold">{formatCents(prize)}</span>
                            </li>
                        ))}
                    </ol>
                </div>
            )}

            <div className="p-3 pb-1.5 text-[11px] font-bold tracking-wide text-text-3 uppercase">Classificação</div>
            {detail.ranking.length === 0 ? (
                <PanelMessage icon={<Users size={20} aria-hidden="true" />} title="Ninguém inscrito ainda">
                    Seja o primeiro a participar.
                </PanelMessage>
            ) : (
                <ol>
                    {detail.ranking.map((row) => (
                        <li key={`${row.rank}-${row.name}`} className={`flex items-center gap-2.5 border-t border-ink-800 px-3 py-2 ${row.is_me ? 'bg-accent/[0.06]' : ''}`}>
                            <RankBadge rank={row.rank} />
                            <InitialsAvatar initials={row.initials} highlight={row.is_me} />
                            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                                {row.name}
                                {row.is_me && <span className="ml-1 text-[11px] font-normal text-text-3">(você)</span>}
                            </span>
                            <span className="shrink-0 text-right leading-tight">
                                <span className={`numeric block text-[13px] font-semibold ${row.profit_cents > 0 ? 'text-up' : row.profit_cents < 0 ? 'text-down' : ''}`}>{formatSignedCents(row.profit_cents)}</span>
                                {row.prize_cents > 0 && <span className="numeric block text-[10.5px] text-up">+{formatCents(row.prize_cents)}</span>}
                            </span>
                        </li>
                    ))}
                </ol>
            )}

            <div className="p-3 text-[10.5px] leading-relaxed text-text-3">
                Regras: o torneio é disputado na conta real. Contam todas as operações com dinheiro real abertas depois da sua inscrição e antes do fim do torneio. Vence quem tiver o maior lucro (ganhos menos perdas); empates ficam com quem
                se inscreveu primeiro. Só concorre a prêmio quem fizer ao menos uma operação. Os prêmios são pagos na conta real quando todas as operações forem apuradas.
            </div>

            <Modal open={shortfall} title="Saldo insuficiente para participar" onClose={() => setShortfall(false)}>
                <div className="flex flex-col gap-2 text-[13px] text-text-2">
                    <p>
                        Você não tem <strong className="numeric text-text-1">{formatCents(detail.min_balance_cents)}</strong> de saldo real para participar deste torneio.
                    </p>
                    <dl className="mt-1 flex flex-col gap-1.5 rounded-lg bg-ink-850 px-3 py-2.5 text-[12.5px]">
                        <div className="flex justify-between gap-3">
                            <dt>Saldo real disponível</dt>
                            <dd className="numeric font-semibold text-text-1">{formatCents(detail.real_balance_cents ?? 0)}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt>Faltam</dt>
                            <dd className="numeric font-semibold text-down">{formatCents(missingCents)}</dd>
                        </div>
                    </dl>
                    <p className="text-[12px] text-text-3">Saldo de bônus não conta para este requisito.</p>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShortfall(false)}>
                        Agora não
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={deposit}>
                        <ArrowDownToLine size={15} aria-hidden="true" />
                        Depositar
                    </button>
                </div>
            </Modal>

            <Modal open={confirming} title={`Participar de ${detail.title}?`} onClose={() => setConfirming(false)}>
                <div className="flex flex-col gap-2 text-[13px] text-text-2">
                    {detail.entry_fee_cents > 0 ? (
                        <p>
                            A taxa de <strong className="numeric text-text-1">{formatCents(detail.entry_fee_cents)}</strong> sai do saldo da sua conta real agora. Ela só é devolvida se o torneio for cancelado.
                        </p>
                    ) : (
                        <p>A inscrição é gratuita.</p>
                    )}
                    <p>
                        Você continua operando na sua conta real, com o seu saldo. Toda operação com dinheiro real aberta até <strong className="text-text-1">{formatDateTime(detail.ends_at)}</strong> conta para o ranking pelo lucro.
                    </p>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
                        Agora não
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" disabled={joining} onClick={() => void join()}>
                        {joining ? 'Inscrevendo…' : 'Confirmar inscrição'}
                    </button>
                </div>
            </Modal>
        </div>
    );
}

/**
 * Trading tournaments: those on the calendar or under way, then the finished
 * ones; each opens to its prizes, its rules and the live ranking.
 */
export function TournamentsPanel() {
    const [tournaments, setTournaments] = useState<Tournament[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [view, setView] = useState<View>('open');
    const [openId, setOpenId] = useState<number | null>(null);
    const now = useNow(30_000);

    useEffect(() => {
        if (openId !== null) return;

        api<{ data: Tournament[] }>('/tournaments')
            .then(({ data }) => setTournaments(data))
            .catch(() => setFailed(true));
    }, [openId]);

    const opened = tournaments?.find((tournament) => tournament.id === openId);
    const shown = (tournaments ?? []).filter((tournament) => (view === 'open' ? ['upcoming', 'running', 'closing'].includes(tournament.status) : ['finished', 'canceled'].includes(tournament.status)));

    if (openId !== null) {
        return (
            <PanelShell title={opened?.title ?? 'Torneio'} onBack={() => setOpenId(null)}>
                <Detail id={openId} />
            </PanelShell>
        );
    }

    return (
        <PanelShell
            title="Torneios"
            toolbar={
                <PanelSelect
                    label="Quais torneios"
                    value={view}
                    onChange={setView}
                    options={[
                        { value: 'open', label: 'Ao vivo e próximos' },
                        { value: 'finished', label: 'Torneios finalizados' },
                    ]}
                />
            }
        >
            {failed ? (
                <PanelMessage title="Não foi possível carregar os torneios.">Verifique sua conexão e tente de novo.</PanelMessage>
            ) : tournaments === null ? (
                <PanelSkeleton rows={3} />
            ) : shown.length === 0 ? (
                <PanelMessage icon={<Trophy size={20} aria-hidden="true" />} title={view === 'open' ? 'Nenhum torneio aberto agora' : 'Nenhum torneio finalizado'}>
                    {view === 'open' ? 'Novos torneios aparecem aqui assim que forem anunciados.' : 'Os resultados dos últimos 30 dias aparecem aqui.'}
                </PanelMessage>
            ) : (
                <div className="flex flex-col gap-3 p-3">
                    {shown.map((tournament) => (
                        <TournamentCard key={tournament.id} tournament={tournament} now={now} onOpen={() => setOpenId(tournament.id)} />
                    ))}
                </div>
            )}
        </PanelShell>
    );
}
