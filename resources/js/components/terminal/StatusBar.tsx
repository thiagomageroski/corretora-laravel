import { Link } from '@inertiajs/react';
import { CircleHelp, MessageSquareText, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';

/** "UTC-3" style label for the visitor's own time zone. */
function utcOffset(date: Date): string {
    const minutes = -date.getTimezoneOffset();
    const hours = Math.trunc(minutes / 60);
    const rest = Math.abs(minutes % 60);

    return `UTC${minutes >= 0 ? '+' : '-'}${Math.abs(hours)}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`;
}

/** Ticks once a second on its own, so the rest of the layout does not re-render. */
function Clock() {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 1000);

        return () => window.clearInterval(timer);
    }, []);

    const day = now.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }).replace(' de ', ' ').toUpperCase();
    const time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    return (
        <span className="flex items-center gap-1.5 text-[11px] tracking-wide text-text-3 uppercase">
            Hora atual:
            <time dateTime={now.toISOString()} className="numeric font-semibold text-text-1 normal-case">
                {day}, {time}
            </time>
            <span>({utcOffset(now)})</span>
        </span>
    );
}

/**
 * The strip along the bottom of the desktop screen: support, the contact
 * address, a shortcut to every setting and the current time.
 */
export function StatusBar({ supportEmail }: { supportEmail: string | null }) {
    return (
        <footer className="hidden h-9 shrink-0 items-center gap-4 border-t border-ink-800/80 bg-ink-950 pr-3 pl-1.5 lg:flex">
            {/* Not wired yet: support will be connected later. */}
            <button type="button" className="flex h-6 cursor-default items-center gap-1.5 rounded-md bg-down px-2.5 text-[11px] font-bold tracking-wide text-white uppercase">
                <MessageSquareText size={14} aria-hidden="true" />
                Suporte
            </button>

            {supportEmail && (
                <a href={`mailto:${supportEmail}`} className="flex items-center gap-1.5 text-[12px] text-text-1 hover:text-accent">
                    <CircleHelp size={14} className="text-text-3" aria-hidden="true" />
                    {supportEmail}
                </a>
            )}
            <span className="text-[11px] tracking-wide text-text-3 uppercase">Todo dia, a toda hora</span>

            <div className="ml-auto flex items-center gap-4">
                <Link href="/conta" className="grid size-7 place-items-center rounded-md text-text-3 transition-colors hover:bg-ink-800 hover:text-text-1" aria-label="Todas as definições" title="Todas as definições">
                    <Settings size={16} aria-hidden="true" />
                </Link>
                <Clock />
            </div>
        </footer>
    );
}
