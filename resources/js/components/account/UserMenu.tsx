import { Link, router, usePage } from '@inertiajs/react';
import { ArrowDownToLine, ArrowUpFromLine, ChevronDown, Copy, History, LayoutDashboard, LogOut, ReceiptText, Settings, UserRound } from 'lucide-react';
import { AccountAvatar } from '@/components/account/AccountSections';
import { Popover } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { defineMessages, useMessages } from '@/lib/i18n';
import { COMMON } from '@/lib/i18n/common';
import type { SharedProps } from '@/lib/types';
import { useAccountPanel, type AccountTab } from '@/stores/accountPanel';
import { openWithdraw } from '@/stores/sidePanel';
import { useToasts } from '@/stores/toasts';

const MESSAGES = defineMessages({
    ...COMMON,
    idCopied: ['ID copiado', 'ID copied', 'ID copiado'],
    finishSteps: ['Conclua os primeiros passos e comece a negociar.', 'Finish the first steps and start trading.', 'Completa los primeros pasos y empieza a operar.'],
    memberSince: ['Data de cadastro', 'Member since', 'Fecha de registro'],
    userId: ['ID do usuário', 'User ID', 'ID de usuario'],
    copyId: ['Copiar ID', 'Copy ID', 'Copiar ID'],
});

function ProgressRing({ value, size = 44 }: { value: number; size?: number }) {
    const radius = (size - 6) / 2;
    const circumference = 2 * Math.PI * radius;

    return (
        <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-ink-700)" strokeWidth="3" />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - value / 100)}
                    className="transition-[stroke-dashoffset] duration-700"
                />
            </svg>
            <span className="numeric absolute text-[11px] font-semibold">{value}%</span>
        </span>
    );
}

/**
 * Account menu in the header: who is signed in, first-steps progress and the
 * shortcuts a broker account usually offers.
 */
export function UserMenu({ onDeposit }: { onDeposit: () => void }) {
    const { props } = usePage<SharedProps>();
    const t = useMessages(MESSAGES);
    const user = props.auth.user;
    const onboarding = props.onboarding;
    const panel = useAccountPanel();
    const push = useToasts((state) => state.push);

    if (!user) return null;

    const openTab = (close: () => void, tab: AccountTab) => {
        close();
        panel.show(tab);
    };

    const copyId = () => {
        navigator.clipboard
            ?.writeText(user.profile_id)
            .then(() => push({ tone: 'info', title: t('idCopied') }))
            .catch(() => undefined);
    };

    const item = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-text-1 transition-colors hover:bg-ink-800';

    return (
        <Popover
            align="right"
            label={t('accountMenu')}
            trigger={({ open, toggle }) => (
                <button type="button" aria-label={t('openAccountMenu')} aria-expanded={open} className="flex h-10 items-center gap-2 rounded-xl px-1.5 transition-colors hover:bg-ink-800 land:px-0.5" onClick={toggle}>
                    <span className="relative shrink-0">
                        <AccountAvatar name={user.name} url={user.avatar_url} size={32} />
                        {/* On a phone the name and its arrow are hidden, so a small badge says the avatar opens a menu. */}
                        <span className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full border-2 border-ink-950 bg-ink-700 text-text-1 md:hidden land:grid" aria-hidden="true">
                            <ChevronDown size={10} strokeWidth={3} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                        </span>
                    </span>
                    <span className="hidden max-w-32 truncate text-[13px] font-semibold md:inline land:hidden">{user.first_name}</span>
                    <ChevronDown size={14} className={`hidden text-text-3 transition-transform md:inline land:hidden ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
            )}
        >
            {(close) => (
                <div className="flex w-[min(92vw,340px)] flex-col sm:w-[580px] sm:flex-row land:w-[min(520px,calc(100vw-var(--phone-rail)-var(--inset-right)-1.75rem))]">
                    <div className="flex flex-col gap-3 border-b border-ink-700 p-3 sm:w-[260px] sm:border-r sm:border-b-0 land:w-[230px]">
                        <div className="flex items-center gap-3">
                            <AccountAvatar name={user.name} url={user.avatar_url} size={44} />
                            <div className="min-w-0">
                                <div className="truncate text-[15px] font-bold">{user.name}</div>
                                <div className="truncate text-xs text-text-3">{user.email}</div>
                            </div>
                        </div>

                        {onboarding && onboarding.progress < 100 && (
                            <button type="button" onClick={() => openTab(close, 'profile')} className="flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-900 p-2.5 text-left transition-colors hover:border-ink-600">
                                <ProgressRing value={onboarding.progress} />
                                <span className="text-[12px] leading-snug text-text-2">{t('finishSteps')}</span>
                            </button>
                        )}

                        <dl className="grid grid-cols-2 gap-2 border-t border-ink-700 pt-3 text-[11px]">
                            <div>
                                <dt className="text-text-3">{t('memberSince')}</dt>
                                <dd className="mt-0.5 text-[13px] text-text-1">{user.member_since ? formatDateTime(user.member_since).split(',')[0] : '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-text-3">{t('userId')}</dt>
                                <dd className="mt-0.5">
                                    <button type="button" className="numeric inline-flex items-center gap-1 text-[13px] text-text-1 hover:text-accent" onClick={copyId} title={t('copyId')}>
                                        {user.profile_id}
                                        <Copy size={12} aria-hidden="true" />
                                    </button>
                                </dd>
                            </div>
                        </dl>
                    </div>

                    <div className="flex flex-1 flex-col p-1.5">
                        <button type="button" role="menuitem" className={item} onClick={() => openTab(close, 'profile')}>
                            <UserRound size={15} className="text-text-3" aria-hidden="true" />
                            {t('personalData')}
                        </button>
                        <button
                            type="button"
                            role="menuitem"
                            className={item}
                            onClick={() => {
                                close();
                                onDeposit();
                            }}
                        >
                            <ArrowDownToLine size={15} className="text-accent" aria-hidden="true" />
                            {t('depositFunds')}
                        </button>
                        <button
                            type="button"
                            role="menuitem"
                            className={item}
                            onClick={() => {
                                close();
                                openWithdraw();
                            }}
                        >
                            <ArrowUpFromLine size={15} className="text-text-3" aria-hidden="true" />
                            {t('withdrawFunds')}
                        </button>
                        <Link href="/transacoes" role="menuitem" className={item} onClick={close}>
                            <ReceiptText size={15} className="text-text-3" aria-hidden="true" />
                            {t('transactionHistory')}
                        </Link>
                        <Link href="/operacoes" role="menuitem" className={item} onClick={close}>
                            <History size={15} className="text-text-3" aria-hidden="true" />
                            {t('tradeHistory')}
                        </Link>
                        <Link href="/conta" role="menuitem" className={item} onClick={close}>
                            <Settings size={15} className="text-text-3" aria-hidden="true" />
                            {t('allSettings')}
                        </Link>
                        {props.auth.user?.is_admin && (
                            <a href="/admin" role="menuitem" className={`${item} text-accent`}>
                                <LayoutDashboard size={15} aria-hidden="true" />
                                {t('adminPanel')}
                            </a>
                        )}
                        <div className="my-1 hairline" />
                        <button type="button" role="menuitem" className={`${item} text-text-2`} onClick={() => router.post('/logout')}>
                            <LogOut size={15} aria-hidden="true" />
                            {t('logout')}
                        </button>
                    </div>
                </div>
            )}
        </Popover>
    );
}
