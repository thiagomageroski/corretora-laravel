import { Link, usePage } from '@inertiajs/react';
import { ArrowDownToLine, ArrowUpFromLine, ChevronRight, History, LayoutDashboard, ReceiptText, Settings, UserRound, type LucideIcon } from 'lucide-react';
import { LanguageSwitcher } from '@/components/ui';
import { pick, useMessages } from '@/lib/i18n';
import { COMMON } from '@/lib/i18n/common';
import type { SharedProps } from '@/lib/types';
import { useAccountPanel } from '@/stores/accountPanel';
import { useCoupons } from '@/stores/coupons';
import { openDeposit, openWithdraw, useSidePanel } from '@/stores/sidePanel';
import { PanelShell } from './PanelShell';
import { PANEL_ITEMS } from './panelItems';

type AccountEntry = { key: string; label: string; icon: LucideIcon; tone?: string } & ({ href: string; external?: boolean } | { run: () => void });

const rowClass = 'flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left text-[13.5px] font-semibold transition-colors hover:bg-ink-800';

/**
 * On a phone the bottom bar has room for a few entries; this lists every
 * container and, below them, the same account options as the account menu.
 */
export function MorePanel() {
    const { props } = usePage<SharedProps>();
    const t = useMessages(COMMON);
    const open = useSidePanel((state) => state.open);
    const close = useSidePanel((state) => state.close);
    const showAccount = useAccountPanel((state) => state.show);
    const couponsWaiting = useCoupons((state) => state.waiting);

    // Each option leaves this menu, so it closes first.
    const then = (run: () => void) => () => {
        close();
        run();
    };

    const entries: AccountEntry[] = [
        { key: 'profile', label: t('personalData'), icon: UserRound, run: then(() => showAccount('profile')) },
        { key: 'deposit', label: t('depositFunds'), icon: ArrowDownToLine, tone: 'text-accent', run: then(() => openDeposit()) },
        { key: 'withdraw', label: t('withdrawFunds'), icon: ArrowUpFromLine, run: then(openWithdraw) },
        { key: 'balance', label: t('transactionHistory'), icon: ReceiptText, href: '/transacoes' },
        { key: 'trades', label: t('tradeHistory'), icon: History, href: '/operacoes' },
        { key: 'settings', label: t('allSettings'), icon: Settings, href: '/conta' },
        ...(props.auth.user?.is_admin ? [{ key: 'admin', label: t('adminPanel'), icon: LayoutDashboard, tone: 'text-accent', href: '/admin', external: true }] : []),
    ];

    return (
        <PanelShell title={t('menu')}>
            <div className="flex items-center justify-between gap-3 border-b border-ink-800 px-3 py-2.5">
                <span className="text-[11px] font-bold tracking-wide text-text-3 uppercase">{t('language')}</span>
                <LanguageSwitcher />
            </div>
            <ul className="grid grid-cols-3 gap-2 p-3">
                {PANEL_ITEMS.map((item) => (
                    <li key={item.key}>
                        <button
                            type="button"
                            className="relative flex aspect-[1.15] w-full flex-col items-center justify-center gap-2 rounded-xl bg-ink-800 text-[12px] font-semibold text-text-2 transition-colors hover:bg-ink-700 hover:text-text-1"
                            onClick={() => open(item.key)}
                        >
                            <item.icon size={22} className="text-accent" aria-hidden="true" />
                            {pick(item.label)}
                            {item.key === 'promotions' && couponsWaiting > 0 && (
                                <span
                                    className="numeric absolute top-2 right-2 grid h-4 min-w-4 place-items-center rounded-full bg-up px-1 text-[9.5px] leading-none font-bold text-ink-950"
                                    aria-label={t('couponsWaiting', { count: couponsWaiting })}
                                >
                                    {couponsWaiting > 9 ? '9+' : couponsWaiting}
                                </span>
                            )}
                        </button>
                    </li>
                ))}
            </ul>

            <div className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-wide text-text-3 uppercase">{t('yourAccount')}</div>
            <ul className="px-1.5 pb-3">
                {entries.map((entry) => {
                    const content = (
                        <>
                            <entry.icon size={18} className={entry.tone ?? 'text-text-3'} aria-hidden="true" />
                            <span className={`flex-1 ${entry.key === 'admin' ? 'text-accent' : ''}`}>{entry.label}</span>
                            <ChevronRight size={16} className="text-text-3" aria-hidden="true" />
                        </>
                    );

                    return (
                        <li key={entry.key}>
                            {'run' in entry ? (
                                <button type="button" className={rowClass} onClick={entry.run}>
                                    {content}
                                </button>
                            ) : entry.external ? (
                                <a href={entry.href} className={rowClass}>
                                    {content}
                                </a>
                            ) : (
                                <Link href={entry.href} className={rowClass} onClick={close}>
                                    {content}
                                </Link>
                            )}
                        </li>
                    );
                })}
            </ul>
        </PanelShell>
    );
}
