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
import { defineMessages, labelled, rich, translator } from '@/lib/i18n';

const MESSAGES = defineMessages({
    upcoming: ['Em breve', 'Coming soon', 'Próximamente'],
    running: ['Ao vivo', 'Live', 'En vivo'],
    closing: ['Apurando', 'Settling', 'Calculando'],
    finished: ['Concluído', 'Finished', 'Finalizado'],
    canceled: ['Cancelado', 'Canceled', 'Cancelado'],
    startsIn: ['Começa em {time}', 'Starts in {time}', 'Empieza en {time}'],
    endsIn: ['Termina em {time}', 'Ends in {time}', 'Termina en {time}'],
    waitingTrades: ['Aguardando as últimas operações', 'Waiting for the last trades', 'Esperando las últimas operaciones'],
    refunded: ['Inscrições devolvidas', 'Entries refunded', 'Inscripciones devueltas'],
    endedAt: ['Encerrado em {date}', 'Ended on {date}', 'Finalizado el {date}'],
    joined: ['Inscrito', 'Joined', 'Inscrito'],
    prizePool: ['Total de prêmios', 'Total prizes', 'Total de premios'],
    entry: ['Participação', 'Entry', 'Participación'],
    free: ['Grátis', 'Free', 'Gratis'],
    participants: ['Participantes', 'Participants', 'Participantes'],
    minBalance: ['Saldo mínimo', 'Minimum balance', 'Saldo mínimo'],
    account: ['Conta', 'Account', 'Cuenta'],
    real: ['Real', 'Real', 'Real'],
    open: ['Acessar torneio', 'Open tournament', 'Entrar al torneo'],
    switchFailed: ['Não foi possível trocar de conta.', 'Could not switch accounts.', 'No se pudo cambiar de cuenta.'],
    joinedTitle: ['Inscrição confirmada', 'Entry confirmed', 'Inscripción confirmada'],
    joinedText: ['A partir de agora, suas operações na conta real contam para o ranking.', 'From now on, your real-account trades count toward the ranking.', 'A partir de ahora, tus operaciones en la cuenta real cuentan para el ranking.'],
    joinFailed: ['Não foi possível fazer a inscrição.', 'Could not complete the entry.', 'No se pudo hacer la inscripción.'],
    loadFailed: ['Não foi possível carregar o torneio.', 'Could not load the tournament.', 'No se pudo cargar el torneo.'],
    checkConnection: ['Verifique sua conexão e tente de novo.', 'Check your connection and try again.', 'Revisa tu conexión e inténtalo de nuevo.'],
    prizes: ['Prêmios', 'Prizes', 'Premios'],
    entrants: ['Inscritos', 'Entrants', 'Inscritos'],
    requirement: [
        'Requisito: ter <strong>{amount}</strong> de saldo real na conta para participar.',
        'Requirement: have <strong>{amount}</strong> of real balance in the account to take part.',
        'Requisito: tener <strong>{amount}</strong> de saldo real en la cuenta para participar.',
    ],
    yourPosition: ['Sua posição', 'Your position', 'Tu posición'],
    finalProfit: ['Lucro final', 'Final profit', 'Ganancia final'],
    tournamentProfit: ['Lucro no torneio', 'Tournament profit', 'Ganancia en el torneo'],
    tradeOne: ['operação', 'trade', 'operación'],
    tradeMany: ['operações', 'trades', 'operaciones'],
    prize: ['Prêmio {amount}', 'Prize {amount}', 'Premio {amount}'],
    full: ['Vagas esgotadas', 'No spots left', 'Plazas agotadas'],
    joinFor: ['Participar por {amount}', 'Join for {amount}', 'Participar por {amount}'],
    joinFree: ['Participar grátis', 'Join for free', 'Participar gratis'],
    needsReal: ['Conta real indisponível no momento: o torneio conta as operações com dinheiro real.', 'Real account unavailable right now: the tournament counts real-money trades.', 'Cuenta real no disponible por ahora: el torneo cuenta las operaciones con dinero real.'],
    tradeReal: ['Operar na conta real', 'Trade on the real account', 'Operar en la cuenta real'],
    prizeTable: ['Premiação', 'Prizes', 'Premios'],
    place: ['{position}º lugar', '#{position}', '{position}.º lugar'],
    standings: ['Classificação', 'Standings', 'Clasificación'],
    nobody: ['Ninguém inscrito ainda', 'Nobody has joined yet', 'Nadie inscrito aún'],
    beFirst: ['Seja o primeiro a participar.', 'Be the first to join.', 'Sé el primero en participar.'],
    you: ['(você)', '(you)', '(tú)'],
    rules: [
        'Regras: o torneio é disputado na conta real. Contam todas as operações com dinheiro real abertas depois da sua inscrição e antes do fim do torneio. Vence quem tiver o maior lucro (ganhos menos perdas); empates ficam com quem se inscreveu primeiro. Só concorre a prêmio quem fizer ao menos uma operação. Os prêmios são pagos na conta real quando todas as operações forem apuradas.',
        'Rules: the tournament is played on the real account. All real-money trades opened after you join and before the tournament ends count. The highest profit (gains minus losses) wins; ties go to whoever joined first. Only players with at least one trade compete for prizes. Prizes are paid to the real account once all trades are settled.',
        'Reglas: el torneo se disputa en la cuenta real. Cuentan todas las operaciones con dinero real abiertas después de tu inscripción y antes del fin del torneo. Gana quien tenga la mayor ganancia (ganancias menos pérdidas); los empates son para quien se inscribió primero. Solo compite por premio quien haga al menos una operación. Los premios se pagan en la cuenta real cuando se liquiden todas las operaciones.',
    ],
    shortTitle: ['Saldo insuficiente para participar', 'Insufficient balance to join', 'Saldo insuficiente para participar'],
    shortText: [
        'Você não tem <strong>{amount}</strong> de saldo real para participar deste torneio.',
        'You do not have <strong>{amount}</strong> of real balance to join this tournament.',
        'No tienes <strong>{amount}</strong> de saldo real para participar en este torneo.',
    ],
    realAvailable: ['Saldo real disponível', 'Real balance available', 'Saldo real disponible'],
    missing: ['Faltam', 'Missing', 'Faltan'],
    bonusDoesNotCount: ['Saldo de bônus não conta para este requisito.', 'Bonus balance does not count toward this requirement.', 'El saldo de bono no cuenta para este requisito.'],
    notNow: ['Agora não', 'Not now', 'Ahora no'],
    deposit: ['Depositar', 'Deposit', 'Depositar'],
    joinTitle: ['Participar de {title}?', 'Join {title}?', '¿Participar en {title}?'],
    fee: [
        'A taxa de <strong>{amount}</strong> sai do saldo da sua conta real agora. Ela só é devolvida se o torneio for cancelado.',
        'The <strong>{amount}</strong> fee comes out of your real account balance now. It is only refunded if the tournament is canceled.',
        'La cuota de <strong>{amount}</strong> sale ahora del saldo de tu cuenta real. Solo se devuelve si el torneo se cancela.',
    ],
    freeEntry: ['A inscrição é gratuita.', 'Entry is free.', 'La inscripción es gratuita.'],
    keepTrading: [
        'Você continua operando na sua conta real, com o seu saldo. Toda operação com dinheiro real aberta até <strong>{date}</strong> conta para o ranking pelo lucro.',
        'You keep trading on your real account, with your balance. Every real-money trade opened until <strong>{date}</strong> counts toward the ranking by profit.',
        'Sigues operando en tu cuenta real, con tu saldo. Toda operación con dinero real abierta hasta <strong>{date}</strong> cuenta para el ranking por ganancia.',
    ],
    joining: ['Inscrevendo…', 'Joining…', 'Inscribiendo…'],
    confirm: ['Confirmar inscrição', 'Confirm entry', 'Confirmar inscripción'],
    tournament: ['Torneio', 'Tournament', 'Torneo'],
    title: ['Torneios', 'Tournaments', 'Torneos'],
    which: ['Quais torneios', 'Which tournaments', 'Qué torneos'],
    liveUpcoming: ['Ao vivo e próximos', 'Live and upcoming', 'En vivo y próximos'],
    finishedList: ['Torneios finalizados', 'Finished tournaments', 'Torneos finalizados'],
    listFailed: ['Não foi possível carregar os torneios.', 'Could not load the tournaments.', 'No se pudieron cargar los torneos.'],
    noneOpen: ['Nenhum torneio aberto agora', 'No tournaments open right now', 'Ningún torneo abierto ahora'],
    noneFinished: ['Nenhum torneio finalizado', 'No finished tournaments', 'Ningún torneo finalizado'],
    noneOpenHint: ['Novos torneios aparecem aqui assim que forem anunciados.', 'New tournaments show up here as soon as they are announced.', 'Los nuevos torneos aparecen aquí en cuanto se anuncian.'],
    noneFinishedHint: ['Os resultados dos últimos 30 dias aparecem aqui.', 'Results from the last 30 days show up here.', 'Los resultados de los últimos 30 días aparecen aquí.'],
});
const t = translator(MESSAGES);

const STATUS: Record<TournamentStatus, { label: string; tone: string }> = {
    upcoming: labelled(() => t('upcoming'), { tone: 'bg-info/15 text-info' }),
    running: labelled(() => t('running'), { tone: 'bg-up text-ink-950' }),
    closing: labelled(() => t('closing'), { tone: 'bg-demo-soft text-demo' }),
    finished: labelled(() => t('finished'), { tone: 'bg-ink-700 text-text-2' }),
    canceled: labelled(() => t('canceled'), { tone: 'bg-down-soft text-down' }),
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
    if (tournament.status === 'upcoming') return t('startsIn', { time: formatTimeLeft(new Date(tournament.starts_at).getTime() - now) });
    if (tournament.status === 'running') return t('endsIn', { time: formatTimeLeft(new Date(tournament.ends_at).getTime() - now) });
    if (tournament.status === 'closing') return t('waitingTrades');
    if (tournament.status === 'canceled') return t('refunded');

    return t('endedAt', { date: formatDateTime(tournament.ends_at) });
}

function TournamentCard({ tournament, now, onOpen }: { tournament: Tournament; now: number; onOpen: () => void }) {
    const status = STATUS[tournament.status];

    return (
        <button type="button" onClick={onOpen} className="group relative w-full overflow-hidden rounded-xl border border-ink-700 bg-gradient-to-br from-ink-800 via-ink-850 to-ink-900 p-3.5 text-left transition-colors hover:border-ink-600">
            <Trophy size={92} strokeWidth={1.2} className="pointer-events-none absolute -right-4 -bottom-5 text-accent/[0.09] transition-transform duration-500 group-hover:-rotate-6" aria-hidden="true" />
            <div className="relative flex items-start justify-between gap-2">
                <h3 className="text-[16px] leading-tight font-bold">{tournament.title}</h3>
                {tournament.joined && <span className="shrink-0 rounded-md bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-accent uppercase">{t('joined')}</span>}
            </div>
            <span className={`relative mt-2 inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${status.tone}`}>{status.label}</span>
            <dl className="relative mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5">
                <div>
                    <dt className="text-[11px] text-text-3">{t('prizePool')}</dt>
                    <dd className="numeric text-[20px] leading-tight font-semibold">{formatCents(tournament.prize_pool_cents)}</dd>
                </div>
                <div>
                    <dt className="text-[11px] text-text-3">{t('entry')}</dt>
                    <dd className="numeric text-[20px] leading-tight font-semibold">{tournament.entry_fee_cents > 0 ? formatCents(tournament.entry_fee_cents) : t('free')}</dd>
                </div>
                <div>
                    <dt className="text-[11px] text-text-3">{t('participants')}</dt>
                    <dd className="numeric text-[16px] leading-tight font-semibold">
                        {tournament.participants}
                        {tournament.max_participants ? <span className="text-[12px] text-text-3"> / {tournament.max_participants}</span> : null}
                    </dd>
                </div>
                {tournament.min_balance_cents > 0 ? (
                    <div>
                        <dt className="text-[11px] text-text-3">{t('minBalance')}</dt>
                        <dd className="numeric text-[13px] leading-tight font-semibold">{formatCents(tournament.min_balance_cents)}</dd>
                    </div>
                ) : (
                    <div>
                        <dt className="text-[11px] text-text-3">{t('account')}</dt>
                        <dd className="text-[13px] leading-tight font-semibold text-real">{t('real')}</dd>
                    </div>
                )}
            </dl>
            <div className="relative mt-3 flex items-center gap-1.5 text-[11px] text-text-2">
                <CalendarClock size={13} className="text-text-3" aria-hidden="true" />
                {timing(tournament, now)}
                <span className="ml-auto inline-flex items-center gap-0.5 font-semibold text-up">
                    {t('open')}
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
            push({ tone: 'down', title: exception instanceof ApiError ? exception.message : t('switchFailed') });
        }
    };

    const join = async () => {
        setJoining(true);

        try {
            await api(`/tournaments/${id}/join`, { method: 'POST' });
            setConfirming(false);
            push({ tone: 'up', title: t('joinedTitle'), detail: t('joinedText') });
            load();
        } catch (exception) {
            if (exception instanceof ApiError && exception.code === 'below_min_balance') {
                setConfirming(false);
                setShortfall(true);
                load();

                return;
            }

            push({ tone: 'down', title: exception instanceof ApiError ? exception.message : t('joinFailed') });
        } finally {
            setJoining(false);
        }
    };

    if (failed) return <PanelMessage title={t('loadFailed')}>{t('checkConnection')}</PanelMessage>;
    if (!detail) return <PanelSkeleton rows={6} />;

    const status = STATUS[detail.status];
    const canJoin = !detail.joined && (detail.status === 'upcoming' || detail.status === 'running');
    const full = detail.max_participants !== null && detail.participants >= detail.max_participants;
    const needsReal = !props.realAccount?.wallet;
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
                        [t('prizes'), formatCents(detail.prize_pool_cents)],
                        [t('entry'), detail.entry_fee_cents > 0 ? formatCents(detail.entry_fee_cents) : t('free')],
                        [t('entrants'), `${detail.participants}${detail.max_participants ? `/${detail.max_participants}` : ''}`],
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
                        {rich(t('requirement', { amount: formatCents(detail.min_balance_cents) }), { strong: (chunk) => <strong className="numeric font-semibold text-text-1">{chunk}</strong> })}
                    </p>
                )}

                {detail.me && (
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-accent/30 bg-accent/[0.06] px-3 py-2.5">
                        <div>
                            <div className="text-[10px] font-bold tracking-wide text-accent uppercase">{t('yourPosition')}</div>
                            <div className="numeric text-[18px] leading-tight font-semibold">{detail.me.rank}º</div>
                        </div>
                        <div className="text-right">
                            <div className="text-[10px] text-text-3 uppercase">{detail.status === 'finished' ? t('finalProfit') : t('tournamentProfit')}</div>
                            <div className={`numeric text-[15px] font-semibold ${detail.me.profit_cents > 0 ? 'text-up' : detail.me.profit_cents < 0 ? 'text-down' : ''}`}>{formatSignedCents(detail.me.profit_cents)}</div>
                            {detail.me.trades !== null && (
                                <div className="numeric text-[11px] text-text-3">
                                    {detail.me.trades} {detail.me.trades === 1 ? t('tradeOne') : t('tradeMany')}
                                </div>
                            )}
                            {detail.me.prize_cents > 0 && <div className="numeric text-[11px] font-semibold text-up">{t('prize', { amount: formatCents(detail.me.prize_cents) })}</div>}
                        </div>
                    </div>
                )}

                <div className="mt-3">
                    {canJoin ? (
                        <>
                            <button type="button" className="btn btn-primary w-full" disabled={full || needsReal} onClick={() => (missingCents > 0 ? setShortfall(true) : setConfirming(true))}>
                                {full ? t('full') : detail.entry_fee_cents > 0 ? t('joinFor', { amount: formatCents(detail.entry_fee_cents) }) : t('joinFree')}
                            </button>
                            {needsReal && <p className="mt-1.5 text-center text-[11px] text-text-3">{t('needsReal')}</p>}
                        </>
                    ) : detail.joined && !onReal && (detail.status === 'running' || detail.status === 'upcoming') ? (
                        <button type="button" className="btn btn-primary w-full" onClick={() => void tradeReal()}>
                            {t('tradeReal')}
                        </button>
                    ) : null}
                </div>
            </div>

            {detail.prizes.length > 0 && (
                <div className="border-b border-ink-800 p-3">
                    <div className="mb-2 text-[11px] font-bold tracking-wide text-text-3 uppercase">{t('prizeTable')}</div>
                    <ol className="grid grid-cols-2 gap-1.5">
                        {detail.prizes.map((prize, index) => (
                            <li key={index} className="flex items-center justify-between rounded-lg bg-ink-850 px-2.5 py-1.5 text-[12px]">
                                <span className="text-text-2">{t('place', { position: index + 1 })}</span>
                                <span className="numeric font-semibold">{formatCents(prize)}</span>
                            </li>
                        ))}
                    </ol>
                </div>
            )}

            <div className="p-3 pb-1.5 text-[11px] font-bold tracking-wide text-text-3 uppercase">{t('standings')}</div>
            {detail.ranking.length === 0 ? (
                <PanelMessage icon={<Users size={20} aria-hidden="true" />} title={t('nobody')}>
                    {t('beFirst')}
                </PanelMessage>
            ) : (
                <ol>
                    {detail.ranking.map((row) => (
                        <li key={`${row.rank}-${row.name}`} className={`flex items-center gap-2.5 border-t border-ink-800 px-3 py-2 ${row.is_me ? 'bg-accent/[0.06]' : ''}`}>
                            <RankBadge rank={row.rank} />
                            <InitialsAvatar initials={row.initials} highlight={row.is_me} />
                            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                                {row.name}
                                {row.is_me && <span className="ml-1 text-[11px] font-normal text-text-3">{t('you')}</span>}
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
                {t('rules')}
            </div>

            <Modal open={shortfall} title={t('shortTitle')} onClose={() => setShortfall(false)}>
                <div className="flex flex-col gap-2 text-[13px] text-text-2">
                    <p>
                        {rich(t('shortText', { amount: formatCents(detail.min_balance_cents) }), { strong: (chunk) => <strong className="numeric text-text-1">{chunk}</strong> })}
                    </p>
                    <dl className="mt-1 flex flex-col gap-1.5 rounded-lg bg-ink-850 px-3 py-2.5 text-[12.5px]">
                        <div className="flex justify-between gap-3">
                            <dt>{t('realAvailable')}</dt>
                            <dd className="numeric font-semibold text-text-1">{formatCents(detail.real_balance_cents ?? 0)}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt>{t('missing')}</dt>
                            <dd className="numeric font-semibold text-down">{formatCents(missingCents)}</dd>
                        </div>
                    </dl>
                    <p className="text-[12px] text-text-3">{t('bonusDoesNotCount')}</p>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShortfall(false)}>
                        {t('notNow')}
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={deposit}>
                        <ArrowDownToLine size={15} aria-hidden="true" />
                        {t('deposit')}
                    </button>
                </div>
            </Modal>

            <Modal open={confirming} title={t('joinTitle', { title: detail.title })} onClose={() => setConfirming(false)}>
                <div className="flex flex-col gap-2 text-[13px] text-text-2">
                    {detail.entry_fee_cents > 0 ? (
                        <p>
                            {rich(t('fee', { amount: formatCents(detail.entry_fee_cents) }), { strong: (chunk) => <strong className="numeric text-text-1">{chunk}</strong> })}
                        </p>
                    ) : (
                        <p>{t('freeEntry')}</p>
                    )}
                    <p>
                        {rich(t('keepTrading', { date: formatDateTime(detail.ends_at) }), { strong: (chunk) => <strong className="text-text-1">{chunk}</strong> })}
                    </p>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
                        {t('notNow')}
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" disabled={joining} onClick={() => void join()}>
                        {joining ? t('joining') : t('confirm')}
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
            <PanelShell title={opened?.title ?? t('tournament')} onBack={() => setOpenId(null)}>
                <Detail id={openId} />
            </PanelShell>
        );
    }

    return (
        <PanelShell
            title={t('title')}
            toolbar={
                <PanelSelect
                    label={t('which')}
                    value={view}
                    onChange={setView}
                    options={[
                        { value: 'open', label: t('liveUpcoming') },
                        { value: 'finished', label: t('finishedList') },
                    ]}
                />
            }
        >
            {failed ? (
                <PanelMessage title={t('listFailed')}>{t('checkConnection')}</PanelMessage>
            ) : tournaments === null ? (
                <PanelSkeleton rows={3} />
            ) : shown.length === 0 ? (
                <PanelMessage icon={<Trophy size={20} aria-hidden="true" />} title={view === 'open' ? t('noneOpen') : t('noneFinished')}>
                    {view === 'open' ? t('noneOpenHint') : t('noneFinishedHint')}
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
