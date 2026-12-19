import { Link, usePage } from '@inertiajs/react';
import { ChartCandlestick, Ellipsis, Eye, EyeOff, WalletMinimal } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import AccountSettings from '@/components/account/AccountSettings';
import { AccountSwitch } from '@/components/account/AccountSwitch';
import { UserMenu } from '@/components/account/UserMenu';
import { AnalysisPanel } from '@/components/panels/AnalysisPanel';
import { HelpPanel } from '@/components/panels/HelpPanel';
import { HistoryPanel } from '@/components/panels/HistoryPanel';
import { LeaderboardPanel } from '@/components/panels/LeaderboardPanel';
import { MorePanel } from '@/components/panels/MorePanel';
import { PANEL_ITEMS } from '@/components/panels/panelItems';
import { PromotionsPanel } from '@/components/panels/PromotionsPanel';
import { StatusBar } from '@/components/terminal/StatusBar';
import { SupportPanel } from '@/components/panels/SupportPanel';
import { TournamentsPanel } from '@/components/panels/TournamentsPanel';
import { DepositDialog } from '@/components/wallet/DepositDialog';
import { WithdrawDialog } from '@/components/wallet/WithdrawDialog';
import { Drawer, FeedIndicator, LanguageSwitcher, Logo, Money, ToastHost } from '@/components/ui';
import { pick, useMessages } from '@/lib/i18n';
import { COMMON } from '@/lib/i18n/common';
import type { SharedProps } from '@/lib/types';
import { useAccountPanel } from '@/stores/accountPanel';
import { useCoupons } from '@/stores/coupons';
import { startMarketFeed } from '@/stores/market';
import { usePreferences } from '@/stores/preferences';
import { useSidePanel, type PanelKey } from '@/stores/sidePanel';
import { useWallet } from '@/stores/wallet';

const PANELS: Record<PanelKey, () => ReactNode> = {
    history: () => <HistoryPanel />,
    promotions: () => <PromotionsPanel />,
    tournaments: () => <TournamentsPanel />,
    analysis: () => <AnalysisPanel />,
    leaders: () => <LeaderboardPanel />,
    help: () => <HelpPanel />,
    support: () => <SupportPanel />,
    more: () => <MorePanel />,
};

/** The containers with their own place in a phone's bottom bar, between Negociar and Mais. */
const MOBILE_PANELS: PanelKey[] = ['history', 'promotions'];

const BALANCE_LABELS = {
    real: COMMON.realBalance,
    demo: COMMON.demoBalance,
} as const;

/** A small green count on a rail or bottom-bar entry. */
function CountDot({ count, label }: { count: number; label: string }) {
    if (count <= 0) return null;

    return (
        <span className="numeric absolute top-1 right-[calc(50%-20px)] grid h-4 min-w-4 place-items-center rounded-full bg-up px-1 text-[9.5px] leading-none font-bold text-ink-950 shadow-[0_0_0_2px_var(--color-ink-900)]" aria-label={label}>
            {count > 9 ? '9+' : count}
        </span>
    );
}

function RailButton({ active, label, icon: Icon, onClick, href, count = 0 }: { active: boolean; label: string; icon: typeof ChartCandlestick; onClick?: () => void; href?: string; count?: number }) {
    const className = `group relative flex w-full shrink-0 flex-col items-center gap-1.5 rounded-xl px-1 py-2.5 text-[10.5px] leading-none font-semibold transition-colors duration-200 ${active ? 'bg-ink-800 text-text-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]' : 'text-text-3 hover:bg-ink-850 hover:text-text-1'}`;
    const content = (
        <>
            {active && <span className="absolute top-3 bottom-3 -left-1.5 w-[3px] rounded-r-full bg-accent shadow-[0_0_14px_2px_var(--color-accent)]" aria-hidden="true" />}
            <Icon size={20} className={`transition-transform duration-200 group-hover:scale-110 ${active ? 'text-accent' : ''}`} aria-hidden="true" />
            <span className="max-w-full truncate">{label}</span>
            <CountDot count={count} label={pick(COMMON.couponsWaiting, { count })} />
        </>
    );

    return href ? (
        <Link href={href} aria-current={active ? 'page' : undefined} className={className}>
            {content}
        </Link>
    ) : (
        <button type="button" aria-expanded={active} className={className} onClick={onClick}>
            {content}
        </button>
    );
}

function MobileTab({ active, label, icon: Icon, onClick, href, count = 0, tourTarget }: { active: boolean; label: string; icon: typeof ChartCandlestick; onClick?: () => void; href?: string; count?: number; tourTarget?: string }) {
    const className = `relative flex min-w-0 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold land:text-[9.5px] transition-colors ${active ? 'text-accent' : 'text-text-3'}`;
    const content = (
        <>
            {active && <span className="absolute top-0 h-[2px] w-8 rounded-b-full bg-accent shadow-[0_0_12px_2px_var(--color-accent)] land:top-1/2 land:left-0 land:h-8 land:w-[2px] land:-translate-y-1/2 land:rounded-r-full land:rounded-bl-none" aria-hidden="true" />}
            <Icon size={19} aria-hidden="true" />
            {label}
            <CountDot count={count} label={pick(COMMON.couponsWaiting, { count })} />
        </>
    );

    return href ? (
        <Link href={href} aria-current={active ? 'page' : undefined} className={className}>
            {content}
        </Link>
    ) : (
        <button type="button" data-tour={tourTarget} aria-expanded={active} className={className} onClick={onClick}>
            {content}
        </button>
    );
}

export default function AppLayout({ children, fullHeight = false, landscapeTabs }: { children: ReactNode; fullHeight?: boolean; /** The page's own sections, shown in the header while a phone is held sideways. */ landscapeTabs?: ReactNode }) {
    const t = useMessages(COMMON);
    const { url, props } = usePage<SharedProps>();
    const accountPanel = useAccountPanel();
    const hideBalance = usePreferences((state) => state.preferences.hide_balance);
    const savePreferences = usePreferences((state) => state.save);
    const wallet = useWallet((state) => state.summary);
    const setWallet = useWallet((state) => state.set);
    const panel = useSidePanel((state) => state.panel);
    const togglePanel = useSidePanel((state) => state.toggle);
    const closePanel = useSidePanel((state) => state.close);
    const environment = wallet?.environment ?? props.environment ?? 'demo';
    const isReal = environment === 'real';
    const [deposit, setDeposit] = useState<{
        open: boolean;
        coupon: string | null;
    }>({ open: false, coupon: null });
    const openDeposit = useCallback((coupon: string | null = null) => setDeposit({ open: true, coupon }), []);
    const closeDeposit = useCallback(() => setDeposit((current) => ({ ...current, open: false })), []);
    const [withdrawOpen, setWithdrawOpen] = useState(false);
    const closeWithdraw = useCallback(() => setWithdrawOpen(false), []);
    // The container that was last open, kept on screen while the column closes.
    const [shownPanel, setShownPanel] = useState<PanelKey | null>(panel);
    const onTrading = url.startsWith('/negociar');
    const couponsWaiting = useCoupons((state) => state.waiting);
    const setCouponsWaiting = useCoupons((state) => state.set);
    const refreshCoupons = useCoupons((state) => state.refresh);
    const userId = props.auth.user?.id;

    useEffect(() => startMarketFeed(), []);

    useEffect(() => {
        const open = (event: Event) => openDeposit((event as CustomEvent<{ coupon?: string | null } | null>).detail?.coupon ?? null);
        window.addEventListener('open-deposit', open);

        return () => window.removeEventListener('open-deposit', open);
    }, [openDeposit]);

    useEffect(() => {
        const open = () => setWithdrawOpen(true);
        window.addEventListener('open-withdraw', open);

        return () => window.removeEventListener('open-withdraw', open);
    }, []);

    useEffect(() => {
        setWallet(props.activeWallet);
    }, [props.activeWallet, setWallet]);

    useEffect(() => {
        setCouponsWaiting(props.couponsWaiting ?? 0);
    }, [props.couponsWaiting, setCouponsWaiting]);

    // Coupons are earned while trading, without a page load: check now and then.
    useEffect(() => {
        if (!userId) return;

        const check = () => {
            if (document.visibilityState === 'visible') void refreshCoupons();
        };
        const timer = window.setInterval(check, 120_000);
        document.addEventListener('visibilitychange', check);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', check);
        };
    }, [userId, refreshCoupons]);

    useEffect(() => {
        if (panel) setShownPanel(panel);
    }, [panel]);

    useEffect(() => {
        if (!panel) return;

        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !document.querySelector('[role="dialog"][aria-modal="true"]')) closePanel();
        };
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [panel, closePanel]);

    const visiblePanel = panel ?? shownPanel;
    const panelTitleEntry = PANEL_ITEMS.find((item) => item.key === visiblePanel)?.title;
    const panelTitle = panelTitleEntry ? pick(panelTitleEntry) : t('menu');

    return (
        <div data-app-shell className="flex h-dvh flex-col land:bg-ink-900">
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                {/* A narrow, fixed rail: each entry is its icon over its name, so the chart keeps the width. */}
                <nav aria-label={t('main')} className="thin-scroll hidden w-[76px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-ink-800/80 bg-gradient-to-b from-ink-900 to-ink-950/95 px-1.5 py-3 lg:flex">
                    <Link href="/" className="mb-4 flex h-9 shrink-0 items-center" aria-label={t('homePage')}>
                        <Logo compact />
                    </Link>

                    <RailButton href="/negociar" label={t('trade')} icon={ChartCandlestick} active={onTrading && panel === null} />
                    {PANEL_ITEMS.map((item) => (
                        <RailButton key={item.key} label={pick(item.label)} icon={item.icon} active={panel === item.key} onClick={() => togglePanel(item.key)} count={item.key === 'promotions' ? couponsWaiting : 0} />
                    ))}
                </nav>

                {/* The container beside the rail: a column on a desktop, the whole screen on a phone. */}
                <aside
                    aria-label={panelTitle}
                    className={`flex-col overflow-hidden bg-ink-900 max-lg:fixed max-lg:inset-x-0 max-lg:top-0 max-lg:bottom-[calc(3.5rem+env(safe-area-inset-bottom))] max-lg:z-40 land:right-auto land:bottom-0 land:left-[var(--phone-rail)] land:w-[min(400px,60vw)] land:border-r land:border-ink-800 land:shadow-[24px_0_48px_-16px_rgba(0,0,0,0.8)] lg:flex lg:shrink-0 lg:border-ink-800/80 lg:transition-[width] lg:duration-300 lg:ease-out ${panel ? 'flex lg:w-[340px] lg:border-r' : 'hidden lg:w-0'}`}
                    onTransitionEnd={() => panel === null && setShownPanel(null)}
                >
                    <div className="h-full w-full lg:w-[340px]">{visiblePanel && PANELS[visiblePanel]()}</div>
                </aside>

                <div className="flex min-h-0 min-w-0 flex-1 flex-col land:pb-[var(--inset-bottom)] land:pl-14">
                    <header className="glass relative z-30 flex h-14 shrink-0 items-center gap-2.5 border-b border-ink-800/80 px-3 sm:gap-3 sm:px-4 land:h-11 land:gap-2 land:px-2">
                        <Link href="/" className="hidden sm:block lg:hidden land:hidden" aria-label={t('homePage')}>
                            <Logo compact />
                        </Link>
                        <span className="hidden sm:inline-flex land:hidden">
                            <AccountSwitch environment={environment} realAccount={props.realAccount} />
                        </span>
                        <span className="sm:hidden land:inline-flex">
                            <AccountSwitch environment={environment} realAccount={props.realAccount} compact />
                        </span>
                        {landscapeTabs && <div className="hidden land:flex">{landscapeTabs}</div>}
                        <span className="hidden xl:inline-flex">
                            <FeedIndicator />
                        </span>

                        <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5 land:gap-1.5">
                            <button type="button" data-tour="deposit" className="btn btn-primary h-10 shrink-0 !px-2.5 sm:!px-4 land:h-[34px] land:!px-2.5" aria-label={t('deposit')} onClick={() => openDeposit()}>
                                <WalletMinimal size={17} aria-hidden="true" />
                                <span className="hidden sm:inline land:hidden land:min-[740px]:inline">{t('deposit')}</span>
                            </button>
                            <div className={`flex h-10 items-center gap-1 rounded-xl border bg-ink-950 px-2.5 sm:pr-1 sm:pl-3 land:h-[34px] land:px-2.5 ${isReal ? 'border-real/40' : 'border-ink-800'}`}>
                                <div className="text-right leading-tight">
                                    <div className={`text-[9px] font-semibold tracking-wider uppercase ${isReal ? 'text-real' : 'text-text-3'}`}>{pick(BALANCE_LABELS[environment])}</div>
                                    <Money cents={wallet?.available_cents ?? 0} className="block text-[13px] font-medium" />
                                </div>
                                <button
                                    type="button"
                                    aria-label={hideBalance ? t('showBalance') : t('hideBalance')}
                                    title={hideBalance ? t('showBalance') : t('hideBalance')}
                                    className="hidden size-8 place-items-center rounded-lg text-text-3 hover:bg-ink-800 hover:text-text-1 sm:grid land:hidden"
                                    onClick={() =>
                                        void savePreferences({
                                            hide_balance: !hideBalance,
                                        })
                                    }
                                >
                                    {hideBalance ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                                </button>
                            </div>

                            <span className="hidden sm:inline-flex land:hidden">
                                <LanguageSwitcher />
                            </span>
                            <UserMenu onDeposit={() => openDeposit()} />
                        </div>
                    </header>

                    <main className={`min-h-0 flex-1 ${fullHeight ? 'overflow-hidden' : 'thin-scroll overflow-y-auto'}`}>{children}</main>

                    <nav aria-label={t('main')} className="glass relative z-40 grid h-[calc(3.5rem+env(safe-area-inset-bottom))] shrink-0 grid-cols-4 border-t border-ink-800/80 pb-[env(safe-area-inset-bottom)] lg:hidden land:fixed land:inset-y-0 land:left-0 land:h-auto land:w-[var(--phone-rail)] land:grid-cols-1 land:grid-rows-4 land:border-t-0 land:border-r land:py-1 land:pb-[max(0.25rem,var(--inset-bottom))] land:pl-[var(--inset-left)]">
                        <MobileTab href="/negociar" label={t('trade')} icon={ChartCandlestick} active={onTrading && panel === null} />
                        {MOBILE_PANELS.map((key) => {
                            const item = PANEL_ITEMS.find((candidate) => candidate.key === key)!;

                            return <MobileTab key={key} label={pick(item.label)} icon={item.icon} active={panel === key} onClick={() => togglePanel(key)} count={key === 'promotions' ? couponsWaiting : 0} />;
                        })}
                        <MobileTab tourTarget="support" label={t('more')} icon={Ellipsis} active={panel !== null && !MOBILE_PANELS.includes(panel)} onClick={() => togglePanel('more')} />
                    </nav>
                </div>
            </div>

            <StatusBar supportEmail={props.supportEmail ?? null} />

            <Drawer open={accountPanel.open} title={t('myAccount')} onClose={accountPanel.close}>
                <AccountSettings />
            </Drawer>
            <DepositDialog open={deposit.open} onClose={closeDeposit} coupon={deposit.coupon} />
            <WithdrawDialog open={withdrawOpen} onClose={closeWithdraw} />
            <ToastHost />
        </div>
    );
}
