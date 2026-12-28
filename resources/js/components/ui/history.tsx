import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Fragment, type Key, type ReactNode } from 'react';
import { dayLabel, groupByDay } from '@/lib/days';
import { defineMessages, translator } from '@/lib/i18n';

const t = translator(
    defineMessages({
        pagination: ['Paginação', 'Pagination', 'Paginación'],
        previous: ['Anterior', 'Previous', 'Anterior'],
        next: ['Próxima', 'Next', 'Siguiente'],
        page: ['Página {current} de {last}', 'Page {current} of {last}', 'Página {current} de {last}'],
    }),
);

/** The row of filter fields above a list. A layer above it, since the period menu opens over the list. */
export function HistoryFilters({ children }: { children: ReactNode }) {
    return <div className="relative z-10 grid gap-x-3 gap-y-4 md:grid-cols-3">{children}</div>;
}

/** A list already in date order, under a heading for each day. Rows are <li> elements. */
export function DayList<T>({ items, dateOf, keyOf, children }: { items: T[]; dateOf: (item: T) => string | null; keyOf: (item: T) => Key; children: (item: T) => ReactNode }) {
    return groupByDay(items, dateOf).map(({ day, date, items: sameDay }) => (
        <section key={day}>
            <h3 className="label border-b border-ink-800/80 bg-ink-950/50 px-4 py-2 sm:px-5">{dayLabel(date)}</h3>
            <ul className="divide-y divide-ink-800/60 border-b border-ink-800/80">
                {sameDay.map((item) => (
                    <Fragment key={keyOf(item)}>{children(item)}</Fragment>
                ))}
            </ul>
        </section>
    ));
}

/** How something ended or is going, in the colour of `tone` (a text colour class). */
export function StatusPill({ label, tone }: { label: string; tone: string }) {
    return (
        <span className={`relative inline-flex items-center gap-1.5 overflow-hidden rounded-full px-2.5 py-1 text-[11px] leading-4 font-semibold whitespace-nowrap ${tone}`}>
            <span className="absolute inset-0 bg-current opacity-10" />
            <span className="size-1.5 rounded-full bg-current" />
            {label}
        </span>
    );
}

export function Pagination({ current, last, previousUrl, nextUrl }: { current: number; last: number; previousUrl: string | null; nextUrl: string | null }) {
    if (last <= 1) return null;

    return (
        <nav className="flex items-center justify-between gap-3 border-b border-ink-800/80 p-3 text-xs text-text-2" aria-label={t('pagination')}>
            {previousUrl ? (
                <Link href={previousUrl} className="btn btn-ghost btn-sm" preserveScroll>
                    <ChevronLeft size={15} aria-hidden="true" />
                    {t('previous')}
                </Link>
            ) : (
                <span />
            )}
            <span>{t('page', { current, last })}</span>
            {nextUrl ? (
                <Link href={nextUrl} className="btn btn-ghost btn-sm" preserveScroll>
                    {t('next')}
                    <ChevronRight size={15} aria-hidden="true" />
                </Link>
            ) : (
                <span />
            )}
        </nav>
    );
}
