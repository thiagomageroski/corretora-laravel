import { Link, router, usePage } from '@inertiajs/react';
import { ArrowDownToLine, ArrowUpFromLine, FlaskConical, Gift, Landmark, ReceiptText, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Money } from '@/components/ui';
import { api } from '@/lib/api';
import { formatCents, formatDayMonth, formatTime } from '@/lib/format';
import type { Deposit, PromotionsOverview, SharedProps, Withdrawal } from '@/lib/types';
import { useAccountPanel } from '@/stores/accountPanel';
import { useSidePanel } from '@/stores/sidePanel';
import { useWallet } from '@/stores/wallet';
import { FullPageLink, PanelMessage, PanelShell } from './PanelShell';

const DEPOSIT_LABELS: Record<Deposit['status'], { label: string; tone: string }> = {
    pending: { label: 'Aguardando', tone: 'text-demo' },
    completed: { label: 'Confirmado', tone: 'text-up' },
    review: { label: 'Em análise', tone: 'text-demo' },
    failed: { label: 'Não concluído', tone: 'text-down' },
    expired: { label: 'Expirado', tone: 'text-text-3' },
    refunded: { label: 'Estornado', tone: 'text-down' },
    charged_back: { label: 'Contestado', tone: 'text-down' },
};

const WITHDRAWAL_LABELS: Record<Withdrawal['status'], { label: string; tone: string }> = {
    requested: { label: 'Em análise', tone: 'text-demo' },
    sending: { label: 'Enviando', tone: 'text-info' },
    processing: { label: 'Em transferência', tone: 'text-info' },
    completed: { label: 'Concluído', tone: 'text-up' },
    failed: { label: 'Devolvido', tone: 'text-down' },
    rejected: { label: 'Recusado', tone: 'text-down' },
    canceled: { label: 'Cancelado', tone: 'text-text-3' },
};

type Movement = { key: string; kind: 'deposit' | 'withdrawal'; at: string; cents: number; status: { label: string; tone: string } };

/**
 * Both balances side by side, deposit and withdrawal one tap away, the bonus
 * still locked, and the latest PIX movements of the real account.
 */
export function WalletPanel() {
    const { props } = usePage<SharedProps>();
    const realAccount = props.realAccount;
    const environment = props.environment ?? 'demo';
    const select = useWallet((state) => state.select);
    const openPanel = useSidePanel((state) => state.open);
    const closePanel = useSidePanel((state) => state.close);
    const showAccount = useAccountPanel((state) => state.show);
    const [movements, setMovements] = useState<Movement[] | null>(null);
    const [bonus, setBonus] = useState<Pick<PromotionsOverview, 'active' | 'locked_cents' | 'real_available_cents'> | null>(null);

    useEffect(() => {
        if (!realAccount?.opened) return;

        let active = true;

        Promise.all([api<{ data: Deposit[] }>('/deposits'), api<{ data: Withdrawal[] }>('/withdrawals'), api<PromotionsOverview>('/promotions')])
            .then(([deposits, withdrawals, promotions]) => {
                if (!active) return;

                setMovements(
                    [
                        ...deposits.data.map((deposit) => ({ key: `d${deposit.id}`, kind: 'deposit' as const, at: deposit.created_at ?? '', cents: deposit.amount_cents, status: DEPOSIT_LABELS[deposit.status] })),
                        ...withdrawals.data.map((withdrawal) => ({ key: `w${withdrawal.id}`, kind: 'withdrawal' as const, at: withdrawal.created_at ?? '', cents: withdrawal.amount_cents, status: WITHDRAWAL_LABELS[withdrawal.status] })),
                    ]
                        .sort((a, b) => b.at.localeCompare(a.at))
                        .slice(0, 8),
                );
                setBonus(promotions.active.length > 0 ? promotions : null);
            })
            .catch(() => active && setMovements([]));

        return () => {
            active = false;
        };
    }, [realAccount?.opened]);

    const withdraw = async () => {
        if (environment !== 'real') {
            await api('/wallet/environment', { method: 'PUT', body: { environment: 'real' } }).catch(() => undefined);
        }

        router.visit('/carteira#saque');
    };

    const realWallet = realAccount?.wallet;
    const demoWallet = props.demoWallet;

    return (
        <PanelShell title="Carteira" footer={<FullPageLink href="/carteira">Abrir carteira completa e extrato</FullPageLink>}>
            <div className="flex flex-col gap-2.5 p-3">
                <div className={`rounded-xl border p-3.5 ${environment === 'real' ? 'border-real/40 bg-real-soft/40' : 'border-ink-800 bg-ink-950/60'}`}>
                    <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-real uppercase">
                            <Landmark size={13} aria-hidden="true" />
                            Conta real
                        </span>
                        {realAccount?.opened && environment !== 'real' && (
                            <button type="button" className="text-[11px] font-semibold text-text-2 hover:text-text-1" onClick={() => void select('real')}>
                                Usar esta conta
                            </button>
                        )}
                    </div>
                    {realAccount?.opened ? (
                        <>
                            <Money cents={(realWallet?.available_cents ?? 0) + (realWallet?.reserved_cents ?? 0)} className="mt-1 block text-[22px] leading-tight font-semibold" />
                            <div className="mt-0.5 text-[11px] text-text-3">
                                Disponível <Money cents={realWallet?.available_cents ?? 0} />
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-2">
                                <Link href="/carteira" className="btn btn-primary btn-sm" onClick={closePanel}>
                                    <ArrowDownToLine size={15} aria-hidden="true" />
                                    Depositar
                                </Link>
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void withdraw()}>
                                    <ArrowUpFromLine size={15} aria-hidden="true" />
                                    Sacar
                                </button>
                            </div>
                        </>
                    ) : (
                        <div className="mt-2 flex flex-col gap-2.5">
                            <p className="text-xs leading-relaxed text-text-2">Abra sua conta real para depositar por PIX, operar com dinheiro de verdade e sacar seus ganhos.</p>
                            <Link href="/carteira?abrir=real" className="btn btn-primary btn-sm">
                                Abrir conta real
                            </Link>
                        </div>
                    )}
                </div>

                {bonus && (
                    <button type="button" className="flex items-start gap-2.5 rounded-xl border border-accent/30 bg-accent/[0.06] p-3 text-left transition-colors hover:border-accent/60" onClick={() => openPanel('promotions')}>
                        <Gift size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                        <span className="text-xs leading-relaxed text-text-2">
                            <strong className="text-text-1">{bonus.active.length === 1 ? 'Bônus em andamento' : `${bonus.active.length} bônus em andamento`}:</strong> <span className="numeric">{formatCents(bonus.locked_cents)}</span> do
                            saldo é bônus e não pode ser sacado. Saldo real para saque: <span className="numeric font-semibold text-text-1">{formatCents(bonus.real_available_cents)}</span>.
                        </span>
                    </button>
                )}

                <div className={`rounded-xl border p-3.5 ${environment === 'demo' ? 'border-demo/30 bg-demo-soft/40' : 'border-ink-800 bg-ink-950/60'}`}>
                    <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-demo uppercase">
                            <FlaskConical size={13} aria-hidden="true" />
                            Conta demo
                        </span>
                        {environment !== 'demo' && (
                            <button type="button" className="text-[11px] font-semibold text-text-2 hover:text-text-1" onClick={() => void select('demo')}>
                                Usar esta conta
                            </button>
                        )}
                    </div>
                    <Money cents={(demoWallet?.available_cents ?? 0) + (demoWallet?.reserved_cents ?? 0)} className="mt-1 block text-[18px] leading-tight font-semibold" />
                    <button type="button" className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-accent hover:underline" onClick={() => showAccount('demo')}>
                        <RotateCcw size={13} aria-hidden="true" />
                        Reiniciar saldo virtual
                    </button>
                </div>
            </div>

            {realAccount?.opened && (
                <>
                    <div className="px-3 pt-1 pb-1.5 text-[11px] font-bold tracking-wide text-text-3 uppercase">Últimos depósitos e saques</div>
                    {movements === null ? (
                        <div className="flex flex-col gap-2 px-3 pb-3">
                            <div className="skeleton h-11 rounded-xl" />
                            <div className="skeleton h-11 rounded-xl" />
                        </div>
                    ) : movements.length === 0 ? (
                        <PanelMessage icon={<ReceiptText size={18} aria-hidden="true" />} title="Nenhum depósito ou saque ainda" />
                    ) : (
                        <ul>
                            {movements.map((movement) => (
                                <li key={movement.key} className="flex items-center gap-2.5 border-t border-ink-800 px-3 py-2.5">
                                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-ink-800">
                                        {movement.kind === 'deposit' ? <ArrowDownToLine size={15} className="text-up" aria-hidden="true" /> : <ArrowUpFromLine size={15} className="text-text-2" aria-hidden="true" />}
                                    </span>
                                    <span className="min-w-0 flex-1 leading-tight">
                                        <span className="block text-[13px] font-semibold">{movement.kind === 'deposit' ? 'Depósito PIX' : 'Saque PIX'}</span>
                                        <span className="numeric block text-[10.5px] text-text-3">{movement.at ? `${formatDayMonth(movement.at)} · ${formatTime(movement.at)}` : '—'}</span>
                                    </span>
                                    <span className="shrink-0 text-right leading-tight">
                                        <span className="numeric block text-[13px] font-semibold">{formatCents(movement.cents)}</span>
                                        <span className={`block text-[10.5px] font-semibold ${movement.status.tone}`}>{movement.status.label}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
        </PanelShell>
    );
}
