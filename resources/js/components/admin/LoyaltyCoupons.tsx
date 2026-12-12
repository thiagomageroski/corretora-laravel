import { router } from '@inertiajs/react';
import { Pencil, Settings2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AdminCard, StatusBadge } from '@/components/admin/ui';
import { Modal, Switch, TextField } from '@/components/ui';
import { bpsPercent, bpsToPercentInput, centsToReais, percentToBps, reaisToCents } from '@/lib/admin';
import { formatCents } from '@/lib/format';

export type LoyaltyTier = {
    tier: string;
    name: string;
    prefix: string;
    bonus_bps: number;
    max_bonus_cents: number;
    min_deposit_cents: number;
    deposited_cents: number;
    volume_cents: number;
    enabled: boolean;
    issued: number;
    used: number;
    granted_cents: number;
};

type LevelPayload = Pick<LoyaltyTier, 'name' | 'prefix' | 'bonus_bps' | 'max_bonus_cents' | 'min_deposit_cents' | 'deposited_cents' | 'volume_cents' | 'enabled'>;

type Rules = { rollover: number; days: number };

function payloadOf(level: LoyaltyTier): LevelPayload {
    return {
        name: level.name,
        prefix: level.prefix,
        bonus_bps: level.bonus_bps,
        max_bonus_cents: level.max_bonus_cents,
        min_deposit_cents: level.min_deposit_cents,
        deposited_cents: level.deposited_cents,
        volume_cents: level.volume_cents,
        enabled: level.enabled,
    };
}

/** Every level goes in each save, with the changed one swapped in. */
function save(levels: LoyaltyTier[], rules: Rules, applyToIssued: boolean, changed: { tier: string; level: LevelPayload } | null, handlers: { onSuccess: () => void; onError: (errors: Record<string, string>) => void; onFinish: () => void }) {
    router.put(
        '/admin/promocoes/niveis',
        {
            rollover_multiplier: rules.rollover,
            coupon_days: rules.days,
            apply_to_issued: applyToIssued,
            levels: Object.fromEntries(levels.map((level) => [level.tier, changed?.tier === level.tier ? changed.level : payloadOf(level)])),
        },
        { preserveScroll: true, ...handlers },
    );
}

function ApplySwitch({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
    return (
        <div className="rounded-xl border border-ink-800 px-4">
            <Switch checked={checked} onChange={onChange} label="Aplicar aos cupons já emitidos" description="Cupons que os clientes ainda não usaram passam a ter os novos valores. Cupons já usados ou presos num PIX aguardando pagamento não mudam." />
        </div>
    );
}

function LevelForm({ level, levels, rules, onClose }: { level: LoyaltyTier; levels: LoyaltyTier[]; rules: Rules; onClose: () => void }) {
    const welcome = level.tier === 'welcome';
    const [form, setForm] = useState({
        name: level.name,
        prefix: level.prefix,
        bonus_percent: bpsToPercentInput(level.bonus_bps),
        max_bonus: centsToReais(level.max_bonus_cents),
        min_deposit: centsToReais(level.min_deposit_cents),
        deposited: centsToReais(level.deposited_cents),
        volume: centsToReais(level.volume_cents),
        enabled: level.enabled,
    });
    const [applyToIssued, setApplyToIssued] = useState(true);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [sending, setSending] = useState(false);
    const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }));
    const error = (field: string) => errors[`levels.${level.tier}.${field}`];

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSending(true);
        save(
            levels,
            rules,
            applyToIssued,
            {
                tier: level.tier,
                level: {
                    name: form.name,
                    prefix: form.prefix,
                    bonus_bps: percentToBps(form.bonus_percent),
                    max_bonus_cents: reaisToCents(form.max_bonus),
                    min_deposit_cents: reaisToCents(form.min_deposit),
                    deposited_cents: welcome ? 0 : reaisToCents(form.deposited),
                    volume_cents: welcome ? 0 : reaisToCents(form.volume),
                    enabled: form.enabled,
                },
            },
            { onSuccess: onClose, onError: setErrors, onFinish: () => setSending(false) },
        );
    };

    return (
        <Modal open title={`Editar cupom ${level.name}`} onClose={onClose}>
            <form onSubmit={submit} className="thin-scroll -mx-6 -mb-6 flex max-h-[72vh] flex-col gap-4 overflow-y-auto px-6 pb-6">
                <div className="grid grid-cols-2 gap-3">
                    <TextField id="level-name" label="Nome do nível" required maxLength={24} value={form.name} error={error('name')} onChange={(event) => set({ name: event.target.value })} />
                    <TextField
                        id="level-prefix"
                        label="Início do código"
                        required
                        maxLength={16}
                        className="font-mono uppercase"
                        value={form.prefix}
                        error={error('prefix')}
                        hint={`Ex.: ${form.prefix || 'CODIGO'}-7KQ2MZ`}
                        onChange={(event) => set({ prefix: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
                    />
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <TextField id="level-percent" label="Bônus (%)" inputMode="decimal" required value={form.bonus_percent} error={error('bonus_bps')} onChange={(event) => set({ bonus_percent: event.target.value })} />
                    <TextField id="level-max" label="Até (R$)" inputMode="decimal" required value={form.max_bonus} error={error('max_bonus_cents')} onChange={(event) => set({ max_bonus: event.target.value })} />
                    <TextField id="level-min" label="Depósito mín. (R$)" inputMode="decimal" required value={form.min_deposit} error={error('min_deposit_cents')} onChange={(event) => set({ min_deposit: event.target.value })} />
                </div>

                {welcome ? (
                    <p className="rounded-lg bg-ink-800/70 p-3 text-xs leading-relaxed text-text-2">Este cupom cai sozinho na conta assim que a pessoa se cadastra e vale {rules.days} dias contados do cadastro.</p>
                ) : (
                    <div>
                        <div className="grid grid-cols-2 gap-3">
                            <TextField id="level-deposited" label="Libera com depósitos de (R$)" inputMode="decimal" required value={form.deposited} error={error('deposited_cents')} onChange={(event) => set({ deposited: event.target.value })} />
                            <TextField id="level-volume" label="E volume operado de (R$)" inputMode="decimal" required value={form.volume} error={error('volume_cents')} onChange={(event) => set({ volume: event.target.value })} />
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-text-3">
                            O cupom cai sozinho quando o cliente soma esses dois valores na conta real (depósitos confirmados e operações encerradas). O cliente não vê essas metas. Vale {rules.days} dias a partir de quando cai.
                        </p>
                    </div>
                )}

                <div className="flex flex-col gap-2">
                    <div className="rounded-xl border border-ink-800 px-4">
                        <Switch checked={form.enabled} onChange={(enabled) => set({ enabled })} label="Ativo" description="Desligado, nenhum cliente recebe este cupom." />
                    </div>
                    <ApplySwitch checked={applyToIssued} onChange={setApplyToIssued} />
                </div>

                <div className="flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
                        Cancelar
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
                        {sending ? 'Salvando…' : 'Salvar alterações'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

function RulesForm({ levels, rules, onClose }: { levels: LoyaltyTier[]; rules: Rules; onClose: () => void }) {
    const [rollover, setRollover] = useState(String(rules.rollover));
    const [days, setDays] = useState(String(rules.days));
    const [applyToIssued, setApplyToIssued] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [sending, setSending] = useState(false);
    const multiplier = Number(rollover) || 0;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSending(true);
        save(levels, { rollover: Number(rollover), days: Number(days) }, applyToIssued, null, { onSuccess: onClose, onError: setErrors, onFinish: () => setSending(false) });
    };

    return (
        <Modal open title="Regras dos cupons" onClose={onClose}>
            <form onSubmit={submit} className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-3">
                    <TextField id="rules-rollover" label="Roll-over (x)" inputMode="numeric" required value={rollover} error={errors.rollover_multiplier} onChange={(event) => setRollover(event.target.value.replace(/\D/g, ''))} />
                    <TextField id="rules-days" label="Validade dos automáticos (dias)" inputMode="numeric" required value={days} error={errors.coupon_days} onChange={(event) => setDays(event.target.value.replace(/\D/g, ''))} />
                </div>
                <p className={`text-xs leading-relaxed ${multiplier > 0 && multiplier < 5 ? 'text-demo' : 'text-text-3'}`}>
                    O cliente libera o bônus ao operar {multiplier || '…'}x o depósito mais o bônus (R$ 200 + R$ 200 pede {formatCents(multiplier * 40_000)}). Vale para todos os cupons, automáticos e manuais, nos depósitos feitos depois de salvar; bônus já em andamento mantêm a meta que tinham.
                    {multiplier > 0 && multiplier < 5 && ' Roll-over baixo facilita transformar bônus em saque operando CALL e PUT ao mesmo tempo.'}
                </p>
                <ApplySwitch checked={applyToIssued} onChange={setApplyToIssued} />

                <div className="flex justify-end gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
                        Cancelar
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
                        {sending ? 'Salvando…' : 'Salvar'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

/**
 * The coupons each client gets on their own: welcome on sign-up, the others
 * when the client reaches the level. Every value is editable here.
 */
export function LoyaltyCouponsCard({ levels, rollover, days }: { levels: LoyaltyTier[]; rollover: number; days: number }) {
    const [editing, setEditing] = useState<LoyaltyTier | 'rules' | null>(null);
    const rules = { rollover, days };

    return (
        <AdminCard
            title="Cupons automáticos"
            action={
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing('rules')}>
                    <Settings2 size={13} aria-hidden="true" />
                    Roll-over {rollover}x · {days} dias
                </button>
            }
        >
            <p className="px-5 pt-3.5 text-xs leading-relaxed text-text-3">Caem sozinhos na aba Promoção de cada cliente: boas-vindas no cadastro, os outros ao atingir as metas. Cada cliente usa cada um uma vez. Mudanças valem para os cupons emitidos depois de salvar.</p>
            <div className="grid gap-3 px-5 py-4 sm:grid-cols-2 xl:grid-cols-4">
                {levels.map((level) => (
                    <div key={level.tier} className={`flex flex-col rounded-xl border border-ink-800 p-3.5 ${level.enabled ? '' : 'opacity-60'}`}>
                        <div className="flex items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-2">
                                <span className="truncate text-[14px] font-semibold">{level.name}</span>
                                {!level.enabled && <StatusBadge label="Desligado" />}
                            </span>
                            <span className="numeric text-[15px] font-bold text-accent">+{bpsPercent(level.bonus_bps)}</span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-text-3">{level.prefix}-XXXXXX</div>

                        <dl className="mt-3 flex flex-col gap-1 text-[11.5px]">
                            <div className="flex justify-between gap-2">
                                <dt className="text-text-3">Bônus até</dt>
                                <dd className="numeric">{formatCents(level.max_bonus_cents)}</dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-text-3">Depósito mín.</dt>
                                <dd className="numeric">{formatCents(level.min_deposit_cents)}</dd>
                            </div>
                            <div className="flex justify-between gap-2">
                                <dt className="text-text-3">Libera</dt>
                                <dd className="numeric text-right">{level.tier === 'welcome' ? 'No cadastro' : `${formatCents(level.deposited_cents)} dep. · ${formatCents(level.volume_cents)} vol.`}</dd>
                            </div>
                        </dl>

                        <dl className="mt-3 mb-3 grid grid-cols-3 gap-1 border-t border-ink-800 pt-3 text-[11px]">
                            <div>
                                <dt className="text-text-3">Emitidos</dt>
                                <dd className="numeric font-semibold">{level.issued}</dd>
                            </div>
                            <div>
                                <dt className="text-text-3">Usados</dt>
                                <dd className="numeric font-semibold">{level.used}</dd>
                            </div>
                            <div>
                                <dt className="text-text-3">Bônus</dt>
                                <dd className="numeric font-semibold">{formatCents(level.granted_cents)}</dd>
                            </div>
                        </dl>

                        <button type="button" className="btn btn-ghost btn-sm mt-auto w-full" onClick={() => setEditing(level)}>
                            <Pencil size={13} aria-hidden="true" />
                            Editar
                        </button>
                    </div>
                ))}
            </div>

            {editing === 'rules' && <RulesForm levels={levels} rules={rules} onClose={() => setEditing(null)} />}
            {editing && editing !== 'rules' && <LevelForm key={editing.tier} level={editing} levels={levels} rules={rules} onClose={() => setEditing(null)} />}
        </AdminCard>
    );
}
