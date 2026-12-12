import { router } from '@inertiajs/react';
import { Pencil, Plus, TicketPercent } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LoyaltyCouponsCard, type LoyaltyTier } from '@/components/admin/LoyaltyCoupons';
import { AdminCard, EmptyRow, Pagination, StatusBadge } from '@/components/admin/ui';
import { FieldError, Modal, Switch, TextField } from '@/components/ui';
import AdminLayout from '@/layouts/AdminLayout';
import { bpsPercent, bpsToPercentInput, centsToReais, fromLocalInput, percentToBps, reaisToCents, toLocalInput, type AdminPage } from '@/lib/admin';
import { formatCents, formatDateTime } from '@/lib/format';

type AdminPromotion = {
    id: number;
    code: string;
    title: string;
    description: string | null;
    bonus_bps: number;
    max_bonus_cents: number;
    min_deposit_cents: number;
    starts_at: string | null;
    ends_at: string | null;
    max_redemptions: number | null;
    is_public: boolean;
    is_active: boolean;
    running: boolean;
    redemptions: number;
    active_grants: number;
    granted_cents: number;
};

type Form = {
    code: string;
    title: string;
    description: string;
    bonus_percent: string;
    max_bonus: string;
    min_deposit: string;
    starts_at: string;
    ends_at: string;
    max_redemptions: string;
    is_public: boolean;
    is_active: boolean;
};

const EMPTY_FORM: Form = {
    code: '',
    title: '',
    description: '',
    bonus_percent: '100',
    max_bonus: '500,00',
    min_deposit: '20,00',
    starts_at: '',
    ends_at: '',
    max_redemptions: '',
    is_public: true,
    is_active: true,
};

function formFrom(promotion: AdminPromotion): Form {
    return {
        code: promotion.code,
        title: promotion.title,
        description: promotion.description ?? '',
        bonus_percent: bpsToPercentInput(promotion.bonus_bps),
        max_bonus: centsToReais(promotion.max_bonus_cents),
        min_deposit: centsToReais(promotion.min_deposit_cents),
        starts_at: toLocalInput(promotion.starts_at),
        ends_at: toLocalInput(promotion.ends_at),
        max_redemptions: promotion.max_redemptions ? String(promotion.max_redemptions) : '',
        is_public: promotion.is_public,
        is_active: promotion.is_active,
    };
}

function payloadFrom(promotion: AdminPromotion) {
    return {
        code: promotion.code,
        title: promotion.title,
        description: promotion.description,
        bonus_bps: promotion.bonus_bps,
        max_bonus_cents: promotion.max_bonus_cents,
        min_deposit_cents: promotion.min_deposit_cents,
        starts_at: promotion.starts_at,
        ends_at: promotion.ends_at,
        max_redemptions: promotion.max_redemptions,
        is_public: promotion.is_public,
        is_active: promotion.is_active,
    };
}

function PromotionForm({ promotion, rollover, onClose }: { promotion: AdminPromotion | null; rollover: number; onClose: () => void }) {
    const [form, setForm] = useState<Form>(() => (promotion ? formFrom(promotion) : EMPTY_FORM));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [sending, setSending] = useState(false);
    const set = (changes: Partial<Form>) => setForm((current) => ({ ...current, ...changes }));
    const exampleDeposit = Math.max(reaisToCents(form.min_deposit), 10_000);
    const exampleBonus = Math.min(Math.floor((exampleDeposit * percentToBps(form.bonus_percent)) / 10_000), reaisToCents(form.max_bonus));

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSending(true);

        const data = {
            code: form.code,
            title: form.title,
            description: form.description || null,
            bonus_bps: percentToBps(form.bonus_percent),
            max_bonus_cents: reaisToCents(form.max_bonus),
            min_deposit_cents: reaisToCents(form.min_deposit),
            starts_at: fromLocalInput(form.starts_at),
            ends_at: fromLocalInput(form.ends_at),
            max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : null,
            is_public: form.is_public,
            is_active: form.is_active,
        };
        const options = { preserveScroll: true, onSuccess: onClose, onError: (received: Record<string, string>) => setErrors(received), onFinish: () => setSending(false) };

        if (promotion) {
            router.put(`/admin/promocoes/${promotion.id}`, data, options);
        } else {
            router.post('/admin/promocoes', data, options);
        }
    };

    return (
        <Modal open title={promotion ? `Editar ${promotion.code}` : 'Novo cupom'} onClose={onClose}>
            <form onSubmit={submit} className="thin-scroll -mx-6 -mb-6 flex max-h-[72vh] flex-col gap-4 overflow-y-auto px-6 pb-6">
                <div className="grid grid-cols-2 gap-3">
                    <TextField
                        id="promotion-code"
                        label="Código"
                        required
                        minLength={3}
                        maxLength={32}
                        className="font-mono uppercase"
                        value={form.code}
                        error={errors.code}
                        placeholder="BEMVINDO100"
                        onChange={(event) => set({ code: event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })}
                    />
                    <TextField id="promotion-title" label="Nome" required maxLength={80} value={form.title} error={errors.title} placeholder="Bônus de boas-vindas" onChange={(event) => set({ title: event.target.value })} />
                </div>
                <div>
                    <label className="label" htmlFor="promotion-description">
                        Descrição (opcional)
                    </label>
                    <textarea id="promotion-description" className="field mt-1.5 !h-16 py-2.5" maxLength={500} value={form.description} onChange={(event) => set({ description: event.target.value })} />
                    <FieldError message={errors.description} />
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <TextField id="promotion-percent" label="Bônus (%)" inputMode="decimal" required value={form.bonus_percent} error={errors.bonus_bps} onChange={(event) => set({ bonus_percent: event.target.value })} />
                    <TextField id="promotion-max" label="Até (R$)" inputMode="decimal" required value={form.max_bonus} error={errors.max_bonus_cents} onChange={(event) => set({ max_bonus: event.target.value })} />
                    <TextField id="promotion-min" label="Depósito mín. (R$)" inputMode="decimal" required value={form.min_deposit} error={errors.min_deposit_cents} onChange={(event) => set({ min_deposit: event.target.value })} />
                </div>

                <p className="rounded-lg bg-ink-800/70 p-3 text-xs leading-relaxed text-text-2">
                    Bônus de até 300%. Volume para liberar: {rollover}x o depósito mais o bônus, igual para todos os cupons. Ex.: depósito de {formatCents(exampleDeposit)} recebe {formatCents(exampleBonus)} de bônus e libera o saldo de bônus depois de{' '}
                    {formatCents(rollover * (exampleDeposit + exampleBonus))} em operações encerradas.
                </p>

                <div className="grid grid-cols-2 gap-3">
                    <TextField id="promotion-start" type="datetime-local" label="Começa (opcional)" value={form.starts_at} error={errors.starts_at} onChange={(event) => set({ starts_at: event.target.value })} />
                    <TextField id="promotion-end" type="datetime-local" label="Termina (opcional)" value={form.ends_at} error={errors.ends_at} onChange={(event) => set({ ends_at: event.target.value })} />
                </div>
                <TextField id="promotion-redemptions" label="Limite de usos" inputMode="numeric" placeholder="Sem limite" hint="Cada cliente usa um cupom uma vez." value={form.max_redemptions} error={errors.max_redemptions} onChange={(event) => set({ max_redemptions: event.target.value.replace(/\D/g, '') })} />

                <div className="divide-y divide-ink-800 rounded-xl border border-ink-800 px-4">
                    <Switch checked={form.is_public} onChange={(is_public) => set({ is_public })} label="Mostrar em Promoções" description="Desligado, o cupom funciona só para quem souber o código." />
                    <Switch checked={form.is_active} onChange={(is_active) => set({ is_active })} label="Ativo" description="Desligado, ninguém consegue usar. Bônus já concedidos continuam valendo." />
                </div>

                <div className="flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
                        Cancelar
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
                        {sending ? 'Salvando…' : promotion ? 'Salvar alterações' : 'Criar cupom'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

function validity(promotion: AdminPromotion): string {
    if (!promotion.starts_at && !promotion.ends_at) return 'Sem prazo';
    if (!promotion.ends_at) return `Desde ${formatDateTime(promotion.starts_at)}`;
    if (!promotion.starts_at) return `Até ${formatDateTime(promotion.ends_at)}`;

    return `${formatDateTime(promotion.starts_at)} → ${formatDateTime(promotion.ends_at)}`;
}

export default function Promotions({ promotions, loyalty, rolloverMultiplier, couponDays }: { promotions: AdminPage<AdminPromotion>; loyalty: LoyaltyTier[]; rolloverMultiplier: number; couponDays: number }) {
    const [editing, setEditing] = useState<AdminPromotion | 'new' | null>(null);

    const toggle = (promotion: AdminPromotion, changes: Partial<Pick<AdminPromotion, 'is_active' | 'is_public'>>) => router.put(`/admin/promocoes/${promotion.id}`, { ...payloadFrom(promotion), ...changes }, { preserveScroll: true });

    return (
        <AdminLayout
            title="Promoções"
            description={`Cupons de bônus no depósito. O bônus entra como saldo de bônus, separado do dinheiro real, quando o depósito é confirmado, e vira saldo real depois de o cliente operar ${rolloverMultiplier}x o depósito mais o bônus. Mudanças valem só para depósitos novos.`}
            actions={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
                    <Plus size={14} aria-hidden="true" />
                    Novo cupom
                </button>
            }
        >
            <LoyaltyCouponsCard levels={loyalty} rollover={rolloverMultiplier} days={couponDays} />

            <AdminCard title={<>Cupons manuais <span className="numeric font-medium text-text-3">· {promotions.total}</span></>}>
                <div className="overflow-x-auto">
                    <table className="data-table min-w-[980px]">
                        <thead>
                            <tr>
                                <th>Cupom</th>
                                <th data-align="right">Bônus</th>
                                <th>Validade</th>
                                <th data-align="right">Usos</th>
                                <th data-align="right">Concedido</th>
                                <th>Visível</th>
                                <th>Ativo</th>
                                <th data-align="right" />
                            </tr>
                        </thead>
                        <tbody>
                            {promotions.data.length === 0 && (
                                <EmptyRow colSpan={8}>
                                    <TicketPercent size={18} className="mx-auto mb-2 text-text-3" aria-hidden="true" />
                                    Nenhum cupom criado ainda.
                                </EmptyRow>
                            )}
                            {promotions.data.map((promotion) => (
                                <tr key={promotion.id} className={promotion.is_active ? '' : 'opacity-60'}>
                                    <td>
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-[13px] font-bold">{promotion.code}</span>
                                            {promotion.running ? <StatusBadge label="Valendo" tone="up" /> : <StatusBadge label="Fora do ar" />}
                                        </div>
                                        <div className="text-[11px] text-text-3">{promotion.title}</div>
                                    </td>
                                    <td data-align="right">
                                        <div className="numeric font-medium text-accent">+{bpsPercent(promotion.bonus_bps)}</div>
                                        <div className="numeric text-[11px] text-text-3">
                                            até {formatCents(promotion.max_bonus_cents)} · mín. {formatCents(promotion.min_deposit_cents)}
                                        </div>
                                    </td>
                                    <td className="numeric text-xs text-text-2">{validity(promotion)}</td>
                                    <td data-align="right" className="numeric">
                                        {promotion.redemptions}
                                        {promotion.max_redemptions ? <span className="text-text-3"> / {promotion.max_redemptions}</span> : null}
                                        <div className="text-[11px] text-text-3">{promotion.active_grants} em andamento</div>
                                    </td>
                                    <td data-align="right" className="numeric">
                                        {formatCents(promotion.granted_cents)}
                                    </td>
                                    <td>
                                        <Switch checked={promotion.is_public} onChange={(is_public) => toggle(promotion, { is_public })} label={promotion.is_public ? 'Sim' : 'Não'} />
                                    </td>
                                    <td>
                                        <Switch checked={promotion.is_active} onChange={(is_active) => toggle(promotion, { is_active })} label={promotion.is_active ? 'Sim' : 'Não'} />
                                    </td>
                                    <td data-align="right">
                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(promotion)}>
                                            <Pencil size={13} aria-hidden="true" />
                                            Editar
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pagination page={promotions} />
            </AdminCard>

            {editing && <PromotionForm promotion={editing === 'new' ? null : editing} rollover={rolloverMultiplier} onClose={() => setEditing(null)} />}
        </AdminLayout>
    );
}
