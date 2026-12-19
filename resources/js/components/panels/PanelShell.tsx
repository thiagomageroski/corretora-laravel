import { Link } from '@inertiajs/react';
import { ArrowRight, ChevronDown, ChevronLeft, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSidePanel } from '@/stores/sidePanel';
import { pick } from '@/lib/i18n';
import { COMMON } from '@/lib/i18n/common';

/**
 * The frame every side container shares: a title with a close button, an
 * optional row of controls under it, and a scrolling body.
 */
export function PanelShell({ title, onBack, toolbar, footer, children }: { title: ReactNode; onBack?: () => void; toolbar?: ReactNode; footer?: ReactNode; children: ReactNode }) {
    const close = useSidePanel((state) => state.close);

    return (
        <div className="flex h-full min-h-0 flex-col">
            <header className="flex h-14 shrink-0 items-center gap-1 border-b border-ink-800 pr-2 pl-4 land:h-11">
                {onBack && (
                    <button type="button" aria-label={pick(COMMON.back)} className="-ml-2 grid size-8 shrink-0 place-items-center rounded-lg text-text-2 hover:bg-ink-800 hover:text-text-1" onClick={onBack}>
                        <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                )}
                <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold">{title}</h2>
                <button type="button" aria-label={pick(COMMON.close)} className="grid size-8 shrink-0 place-items-center rounded-lg text-text-3 hover:bg-ink-800 hover:text-text-1" onClick={close}>
                    <X size={17} aria-hidden="true" />
                </button>
            </header>
            {toolbar && <div className="shrink-0 border-b border-ink-800 px-3 py-2.5">{toolbar}</div>}
            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">{children}</div>
            {footer && <div className="shrink-0 border-t border-ink-800 p-3">{footer}</div>}
        </div>
    );
}

/** Tabs under a container title, underlined like the reference brokers. */
export function PanelTabs<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string }) {
    return (
        <div className="-mx-3 -my-2.5 grid border-ink-800" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="tablist" aria-label={label}>
            {options.map((option) => {
                const active = option.value === value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`relative h-11 text-[12px] font-bold tracking-wide uppercase transition-colors ${active ? 'text-accent' : 'text-text-3 hover:text-text-1'}`}
                        onClick={() => onChange(option.value)}
                    >
                        {option.label}
                        {active && <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-accent" aria-hidden="true" />}
                    </button>
                );
            })}
        </div>
    );
}

/** A native select styled as the dark dropdowns of the reference brokers. */
export function PanelSelect<T extends string>({ value, options, onChange, label, icon }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string; icon?: ReactNode }) {
    return (
        <label className="relative flex h-10 items-center rounded-lg bg-ink-800 text-[13px] font-semibold transition-colors focus-within:ring-1 focus-within:ring-ink-600 hover:bg-ink-700">
            <span className="sr-only">{label}</span>
            {icon && <span className="pointer-events-none absolute left-3 text-text-3">{icon}</span>}
            <select className={`h-full w-full cursor-pointer appearance-none bg-transparent pr-9 outline-none ${icon ? 'pl-9' : 'pl-3'}`} value={value} onChange={(event) => onChange(event.target.value as T)}>
                {options.map((option) => (
                    <option key={option.value} value={option.value} className="bg-ink-850">
                        {option.label}
                    </option>
                ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-3 text-text-3" aria-hidden="true" />
        </label>
    );
}

/** Link to the full page behind a container. */
export function FullPageLink({ href, children }: { href: string; children: ReactNode }) {
    const close = useSidePanel((state) => state.close);

    return (
        <Link href={href} className="btn btn-ghost btn-sm w-full justify-center" onClick={close}>
            {children}
            <ArrowRight size={14} aria-hidden="true" />
        </Link>
    );
}

export function PanelSkeleton({ rows = 6 }: { rows?: number }) {
    return (
        <div className="flex flex-col gap-2 p-3" aria-busy="true" aria-label={pick(COMMON.loading)}>
            {Array.from({ length: rows }, (_, index) => (
                <div key={index} className="skeleton h-14 rounded-xl" />
            ))}
        </div>
    );
}

export function PanelMessage({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
    return (
        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            {icon && <span className="mb-1 grid size-11 place-items-center rounded-2xl bg-ink-800 text-text-2">{icon}</span>}
            <p className="text-[14px] font-semibold">{title}</p>
            {children && <div className="text-xs leading-relaxed text-text-3">{children}</div>}
            {action && <div className="mt-2">{action}</div>}
        </div>
    );
}

/** Initials in a circle, for people in rankings: avatars are private. */
export function InitialsAvatar({ initials, highlight = false }: { initials: string; highlight?: boolean }) {
    return (
        <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold ${highlight ? 'bg-accent text-on-accent' : 'bg-ink-700 text-text-2'}`} aria-hidden="true">
            {initials}
        </span>
    );
}

/** Gold, silver and bronze for the podium; a plain number after it. */
export function RankBadge({ rank }: { rank: number | null }) {
    if (rank === null) return <span className="numeric w-7 shrink-0 text-center text-[13px] text-text-3">–</span>;

    const podium = ['from-[#f5d36b] to-[#c9971c] text-[#3b2a00]', 'from-[#e5e7eb] to-[#9ca3af] text-[#1f2937]', 'from-[#e7a97a] to-[#a8612f] text-[#2b1404]'][rank - 1];

    return podium ? (
        <span className={`numeric grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-b text-[12px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] ${podium}`}>{rank}</span>
    ) : (
        <span className="numeric w-7 shrink-0 text-center text-[13px] font-semibold text-text-2">{rank}</span>
    );
}
