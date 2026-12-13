import { router } from '@inertiajs/react';
import { Ban, Minus, Pencil, Plus, Trophy } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ActionDialog, AdminCard, EmptyRow, Pagination, StatusBadge, type PendingAction } from '@/components/admin/ui';
import { FieldError, Modal, TextField } from '@/components/ui';
import AdminLayout from '@/layouts/AdminLayout';
import { bpsPercent, bpsToPercentInput, centsToReais, fromLocalInput, percentToBps, reaisToCents, toLocalInput, type AdminPage, type Tone } from '@/lib/admin';
import { formatCents, formatDateTime } from '@/lib/format';
import type { TournamentStatus } from '@/lib/types';

type AdminTournament = {
    id: number;
    title: string;
    description: string | null;
    status: TournamentStatus;
    starts_at: string;
    ends_at: string;
    entry_fee_cents: number;
    min_balance_cents: number;
    prize_pool_cents: number;
    prize_distribution_bps: number[];
    max_participants: number | null;
    participants: number;
    fees_cents: number;
    prizes_paid_cents: number;
    cancel_reason: string | null;
};

const STATUSES: Record<TournamentStatus, { label: string; tone: Tone }> = {
    upcoming: { label: 'Em breve', tone: 'accent' },
    running: { label: 'Em andamento', tone: 'up' },
    closing: { label: 'Apurando', tone: 'demo' },
    finished: { label: 'Encerrado', tone: 'neutral' },
    canceled: { label: 'Cancelado', tone: 'down' },
};

type Form = {
    title: string;
    description: string;
    starts_at: string;
    ends_at: string;
    entry_fee: string;
    min_balance: string;
    prize_pool: string;
    distribution: string[];
    max_participants: string;
};

function emptyForm(): Form {
    const start = new Date(Date.now() + 60 * 60_000);
    start.setMinutes(0, 0, 0);

    return {
        title: '',
        description: '',
        starts_at: toLocalInput(start.toISOString()),
        ends_at: toLocalInput(new Date(start.getTime() + 7 * 24 * 60 * 60_000).toISOString()),
        entry_fee: '0,00',
        min_balance: '0,00',
        prize_pool: '500,00',
        distribution: ['50', '30', '20'],
        max_participants: '',
    };
}

function formFrom(tournament: AdminTournament): Form {
    return {
        title: tournament.title,
        description: tournament.description ?? '',
        starts_at: toLocalInput(tournament.starts_at),
        ends_at: toLocalInput(tournament.ends_at),
        entry_fee: centsToReais(tournament.entry_fee_cents),
        min_balance: centsToReais(tournament.min_balance_cents),
        prize_pool: centsToReais(tournament.prize_pool_cents),
        distribution: tournament.prize_distribution_bps.map(bpsToPercentInput),
        max_participants: tournament.max_participants ? String(tournament.max_participants) : '',
    };
}

function TournamentForm({ tournament, onClose }: { tournament: AdminTournament | null; onClose: () => void }) {
    const [form, setForm] = useState<Form>(() => (tournament ? formFrom(tournament) : emptyForm()));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [sending, setSending] = useState(false);
    const locked = tournament !== null && tournament.participants > 0;
    const set = (changes: Partial<Form>) => setForm((current) => ({ ...current, ...changes }));
    const distributionBps = form.distribution.map(percentToBps);
    const distributionTotal = distributionBps.reduce((sum, bps) => sum + (Number.isFinite(bps) ? bps : 0), 0);
    const poolCents = reaisToCents(form.prize_pool);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSending(true);

        const data = {
            title: form.title,
            description: form.description || null,
            starts_at: fromLocalInput(form.starts_at),
            ends_at: fromLocalInput(form.ends_at),
            entry_fee_cents: reaisToCents(form.entry_fee),
            min_balance_cents: reaisToCents(form.min_balance),
            prize_pool_cents: poolCents,
            prize_distribution_bps: distributionBps,
            max_participants: form.max_participants ? Number(form.max_participants) : null,
        };
        const options = { preserveScroll: true, onSuccess: onClose, onError: (received: Record<string, string>) => setErrors(received), onFinish: () => setSending(false) };

        if (tournament) {
            router.put(`/admin/torneios/${tournament.id}`, data, options);
        } else {
            router.post('/admin/torneios', data, options);
        }
    };

    const distributionError = Object.entries(errors).find(([key]) => key.startsWith('prize_distribution_bps'))?.[1];

    return (
        <Modal open title={tournament ? `Editar ${tournament.title}` : 'Novo torneio'} onClose={onClose}>
            <form onSubmit={submit} className="thin-scroll -mx-6 -mb-6 flex max-h-[72vh] flex-col gap-4 overflow-y-auto px-6 pb-6">
                <TextField id="tournament-title" label="Nome" required maxLength={80} value={form.title} error={errors.title} onChange={(event) => set({ title: event.target.value })} placeholder="Torneio de fim de semana" />
                <div>
                    <label className="label" htmlFor="tournament-description">
                        Descrição (opcional)
                    </label>
                    <textarea id="tournament-description" className="field mt-1.5 !h-20 py-2.5" maxLength={500} value={form.description} onChange={(event) => set({ description: event.target.value })} />
                    <FieldError message={errors.description} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <TextField id="tournament-start" type="datetime-local" label="Início" required disabled={locked} value={form.starts_at} error={errors.starts_at} onChange={(event) => set({ starts_at: event.target.value })} />
                    <TextField id="tournament-end" type="datetime-local" label="Fim" required value={form.ends_at} error={errors.ends_at} onChange={(event) => set({ ends_at: event.target.value })} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <TextField
                        id="tournament-fee"
                        label="Taxa de inscrição (R$)"
                        inputMode="decimal"
                        required
                        disabled={locked}
                        value={form.entry_fee}
                        error={errors.entry_fee_cents}
                        hint="0 para entrada gratuita"
                        onChange={(event) => set({ entry_fee: event.target.value })}
                    />
                    <TextField id="tournament-pool" label="Prêmio total (R$)" inputMode="decimal" required value={form.prize_pool} error={errors.prize_pool_cents} onChange={(event) => set({ prize_pool: event.target.value })} />
                </div>
                {locked && <p className="-mt-2 text-xs text-text-3">Já há inscritos: taxa e início ficam fixos.</p>}
                <p className="-mt-1 text-xs text-text-3">O torneio é disputado na conta real: conta o lucro das operações com dinheiro real feitas depois da inscrição.</p>

                <div className="grid grid-cols-2 gap-3">
                    <TextField
                        id="tournament-min-balance"
                        label="Saldo mínimo para participar (R$)"
                        inputMode="decimal"
                        required
                        value={form.min_balance}
                        error={errors.min_balance_cents}
                        hint="Dinheiro real na conta; 0 para sem exigência"
                        onChange={(event) => set({ min_balance: event.target.value })}
                    />
                    <TextField
                        id="tournament-max"
                        label="Limite de vagas"
                        inputMode="numeric"
                        placeholder="Sem limite"
                        value={form.max_participants}
                        error={errors.max_participants}
                        onChange={(event) => set({ max_participants: event.target.value.replace(/\D/g, '') })}
                    />
                </div>

                <fieldset>
                    <legend className="label">Divisão do prêmio por colocação</legend>
                    <ol className="mt-1.5 flex flex-col gap-1.5">
                        {form.distribution.map((percent, index) => (
                            <li key={index} className="flex items-center gap-2">
                                <span className="numeric w-8 text-[13px] text-text-3">{index + 1}º</span>
                                <div className="relative w-24">
                                    <input
                                        className="field numeric !h-9 !pr-7 text-right"
                                        aria-label={`Porcentagem do ${index + 1}º lugar`}
                                        inputMode="decimal"
                                        required
                                        value={percent}
                                        onChange={(event) => set({ distribution: form.distribution.map((value, position) => (position === index ? event.target.value : value)) })}
                                    />
                                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-text-3">%</span>
                                </div>
                                <span className="numeric flex-1 text-right text-[12px] text-text-2">{Number.isFinite(distributionBps[index]) ? formatCents(Math.floor((poolCents * distributionBps[index]) / 10_000)) : '—'}</span>
                            </li>
                        ))}
                    </ol>
                    <div className="mt-2 flex items-center gap-2">
                        <button type="button" className="btn btn-ghost btn-sm" disabled={form.distribution.length >= 20} onClick={() => set({ distribution: [...form.distribution, '1'] })}>
                            <Plus size={13} aria-hidden="true" />
                            Colocação
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" disabled={form.distribution.length <= 1} onClick={() => set({ distribution: form.distribution.slice(0, -1) })}>
                            <Minus size={13} aria-hidden="true" />
                            Remover
                        </button>
                        <span className={`numeric ml-auto text-xs ${distributionTotal > 10_000 ? 'text-down' : 'text-text-3'}`}>Total {bpsPercent(distributionTotal)}</span>
                    </div>
                    <FieldError message={distributionError} />
                    <p className="mt-1.5 text-xs leading-relaxed text-text-3">
                        Cada colocação recebe igual ou menos que a anterior. O prêmio é pago pela plataforma no saldo real dos vencedores que operaram, mesmo que as taxas arrecadadas não cubram o valor.
                    </p>
                </fieldset>

                <div className="flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
                        Cancelar
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
                        {sending ? 'Salvando…' : tournament ? 'Salvar alterações' : 'Criar torneio'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

export default function Tournaments({ tournaments }: { tournaments: AdminPage<AdminTournament> }) {
    const [editing, setEditing] = useState<AdminTournament | 'new' | null>(null);
    const [pending, setPending] = useState<PendingAction | null>(null);

    return (
        <AdminLayout
            title="Torneios"
            description="Competições com saldo próprio. A taxa sai do saldo real do cliente; ao fim, o ranking por saldo define quem recebe os prêmios no saldo real."
            actions={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
                    <Plus size={14} aria-hidden="true" />
                    Novo torneio
                </button>
            }
        >
            <AdminCard title={<span className="numeric">{tournaments.total} torneio(s)</span>}>
                <div className="overflow-x-auto">
                    <table className="data-table min-w-[940px]">
                        <thead>
                            <tr>
                                <th>Torneio</th>
                                <th>Situação</th>
                                <th data-align="right">Inscritos</th>
                                <th data-align="right">Taxa</th>
                                <th data-align="right">Prêmios</th>
                                <th data-align="right">Arrecadado / pago</th>
                                <th data-align="right" />
                            </tr>
                        </thead>
                        <tbody>
                            {tournaments.data.length === 0 && (
                                <EmptyRow colSpan={7}>
                                    <Trophy size={18} className="mx-auto mb-2 text-text-3" aria-hidden="true" />
                                    Nenhum torneio criado ainda.
                                </EmptyRow>
                            )}
                            {tournaments.data.map((tournament) => {
                                const editable = tournament.status !== 'finished' && tournament.status !== 'canceled';

                                return (
                                    <tr key={tournament.id}>
                                        <td>
                                            <div className="font-semibold">{tournament.title}</div>
                                            <div className="numeric text-[11px] text-text-3">
                                                {formatDateTime(tournament.starts_at)} → {formatDateTime(tournament.ends_at)}
                                            </div>
                                            {tournament.cancel_reason && <div className="text-[11px] text-down">Motivo: {tournament.cancel_reason}</div>}
                                        </td>
                                        <td>
                                            <StatusBadge label={STATUSES[tournament.status].label} tone={STATUSES[tournament.status].tone} />
                                        </td>
                                        <td data-align="right" className="numeric">
                                            {tournament.participants}
                                            {tournament.max_participants ? <span className="text-text-3"> / {tournament.max_participants}</span> : null}
                                        </td>
                                        <td data-align="right" className="numeric">
                                            {tournament.entry_fee_cents > 0 ? formatCents(tournament.entry_fee_cents) : 'Grátis'}
                                        </td>
                                        <td data-align="right">
                                            <div className="numeric font-medium text-accent">{formatCents(tournament.prize_pool_cents)}</div>
                                            <div className="numeric text-[11px] text-text-3">{tournament.prize_distribution_bps.map((bps) => bpsPercent(bps)).join(' · ')}</div>
                                        </td>
                                        <td data-align="right" className="numeric text-xs">
                                            <div>{formatCents(tournament.fees_cents)}</div>
                                            <div className="text-text-3">{formatCents(tournament.prizes_paid_cents)}</div>
                                        </td>
                                        <td data-align="right">
                                            {editable && (
                                                <div className="flex justify-end gap-1">
                                                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(tournament)}>
                                                        <Pencil size={13} aria-hidden="true" />
                                                        Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-ghost btn-sm text-down"
                                                        onClick={() =>
                                                            setPending({
                                                                url: `/admin/torneios/${tournament.id}/cancelar`,
                                                                title: `Cancelar ${tournament.title}`,
                                                                description:
                                                                    tournament.participants > 0
                                                                        ? `As ${tournament.participants} inscrições são encerradas e cada taxa paga volta ao saldo real do cliente. Ninguém recebe prêmio.`
                                                                        : 'Ainda não há inscritos. O torneio deixa de aparecer para os clientes.',
                                                                confirmLabel: 'Cancelar torneio',
                                                                tone: 'danger',
                                                                noteField: 'reason',
                                                            })
                                                        }
                                                    >
                                                        <Ban size={13} aria-hidden="true" />
                                                        Cancelar
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                <Pagination page={tournaments} />
            </AdminCard>

            {editing && <TournamentForm tournament={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
            <ActionDialog action={pending} onClose={() => setPending(null)} />
        </AdminLayout>
    );
}
