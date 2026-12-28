import { CalendarDays, Check, ChevronDown } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Popover } from './overlay';
import { dayKey, formatCalendarDay } from '@/lib/format';
import { defineMessages, translator } from '@/lib/i18n';
import { matchingPreset, PERIOD_PRESETS, presetPeriod, type Period, type PeriodPreset } from '@/lib/period';

const MESSAGES = defineMessages({
    label: ['Filtrar por período', 'Filter by period', 'Filtrar por período'],
    all: ['Todo o período', 'All time', 'Todo el período'],
    today: ['Hoje', 'Today', 'Hoy'],
    '7d': ['Últimos 7 dias', 'Last 7 days', 'Últimos 7 días'],
    '30d': ['Últimos 30 dias', 'Last 30 days', 'Últimos 30 días'],
    '90d': ['Últimos 90 dias', 'Last 90 days', 'Últimos 90 días'],
    custom: ['Escolher datas', 'Choose dates', 'Elegir fechas'],
    from: ['De', 'From', 'Desde'],
    to: ['Até', 'To', 'Hasta'],
    fromDay: ['Desde {date}', 'Since {date}', 'Desde {date}'],
    toDay: ['Até {date}', 'Until {date}', 'Hasta {date}'],
    apply: ['Aplicar', 'Apply', 'Aplicar'],
});
const t = translator(MESSAGES);

function periodLabel(period: Period, preset: PeriodPreset | null): string {
    if (preset) return t(preset);

    const from = period.from && formatCalendarDay(period.from);
    const to = period.to && formatCalendarDay(period.to);

    if (from && to) return from === to ? from : `${from} – ${to}`;

    return from ? t('fromDay', { date: from }) : t('toDay', { date: to ?? '' });
}

function CustomDates({ period, today, onApply }: { period: Period; today: string; onApply: (period: Period) => void }) {
    const [from, setFrom] = useState(period.from ?? '');
    const [to, setTo] = useState(period.to ?? '');
    const isValid = (from !== '' || to !== '') && (from === '' || to === '' || from <= to);

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (isValid) onApply({ from: from || null, to: to || null });
    };

    return (
        <form onSubmit={submit} className="mt-1.5 flex flex-col gap-2.5 border-t border-ink-700 px-2.5 pt-3 pb-1.5">
            <span className="label">{t('custom')}</span>
            <div className="grid grid-cols-2 gap-2">
                {(
                    [
                        ['from', from, setFrom],
                        ['to', to, setTo],
                    ] as const
                ).map(([key, value, onChange]) => (
                    <label key={key} className="flex flex-col gap-1 text-xs text-text-2">
                        {t(key)}
                        <input type="date" className="field !h-9 !px-2 text-xs [color-scheme:dark]" max={today} value={value} aria-invalid={!isValid && from !== '' && to !== ''} onChange={(event) => onChange(event.target.value)} />
                    </label>
                ))}
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!isValid}>
                {t('apply')}
            </button>
        </form>
    );
}

/** A form field that chooses the days a list covers: a ready-made period or two dates. */
export function PeriodFilter({ period, onChange, label }: { period: Period; onChange: (period: Period) => void; label: string }) {
    const today = dayKey(new Date());
    const preset = matchingPreset(period, today);

    return (
        <div className="min-w-0">
            <span className="mb-1.5 block text-xs font-medium text-text-2" aria-hidden="true">
                {label}
            </span>
            <Popover
                label={t('label')}
                block
                align="right"
                trigger={({ open, toggle }) => (
                    <button type="button" className={`field flex cursor-pointer items-center gap-2 text-left text-[13px] font-semibold ${preset === 'all' ? '' : '!text-accent'}`} aria-expanded={open} aria-label={`${t('label')}: ${periodLabel(period, preset)}`} onClick={toggle}>
                        <CalendarDays size={14} className="shrink-0" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{periodLabel(period, preset)}</span>
                        <ChevronDown size={16} className={`shrink-0 text-text-3 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                )}
            >
                {(close) => (
                    <div className="w-72">
                        {PERIOD_PRESETS.map((option) => (
                            <button
                                key={option}
                                type="button"
                                role="menuitemradio"
                                aria-checked={preset === option}
                                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-ink-800 ${preset === option ? 'font-semibold text-text-1' : 'text-text-2'}`}
                                onClick={() => {
                                    close();
                                    onChange(presetPeriod(option, today));
                                }}
                            >
                                {t(option)}
                                {preset === option && <Check size={14} className="text-accent" aria-hidden="true" />}
                            </button>
                        ))}
                        <CustomDates
                            key={`${period.from}:${period.to}`}
                            period={period}
                            today={today}
                            onApply={(next) => {
                                close();
                                onChange(next);
                            }}
                        />
                    </div>
                )}
            </Popover>
        </div>
    );
}
