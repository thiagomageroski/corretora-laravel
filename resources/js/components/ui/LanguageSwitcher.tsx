import { router } from '@inertiajs/react';
import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { LOCALES, localeInfo, useTranslation, type Locale, type LocaleInfo } from '@/lib/i18n';
import { Popover } from './overlay';

/** The country flag of a language, round like the currency flags of the asset icons. Decorative: the name is beside it. */
function LanguageFlag({ locale, size }: { locale: LocaleInfo; size: number }) {
    return <img src={`/asset-icons/flags/${locale.flag}.svg`} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover ring-1 ring-white/10" style={{ width: size, height: size }} />;
}

/**
 * Picks the site language. The server keeps the choice in a cookie and the
 * page reloads its texts in place, keeping the scroll position.
 */
export function LanguageSwitcher() {
    const { locale, t } = useTranslation();
    const [saving, setSaving] = useState(false);
    const current = localeInfo(locale);

    const choose = (code: Locale, close: () => void) => {
        close();

        if (code === locale) return;

        router.post('/locale', { locale: code }, { preserveScroll: true, onStart: () => setSaving(true), onFinish: () => setSaving(false) });
    };

    return (
        <Popover
            align="right"
            label={t('language.label')}
            trigger={({ open, toggle }) => (
                <button
                    type="button"
                    className="btn btn-ghost btn-sm gap-1.5 !px-2.5"
                    aria-label={t('language.change', { language: current.label })}
                    aria-expanded={open}
                    aria-busy={saving || undefined}
                    disabled={saving}
                    onClick={toggle}
                >
                    <LanguageFlag locale={current} size={18} />
                    <span className="hidden text-[12px] font-semibold tracking-wide sm:block">{current.short}</span>
                    <ChevronDown size={13} className={`hidden text-text-3 transition-transform sm:block ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
            )}
        >
            {(close) => (
                <div className="flex flex-col">
                    {LOCALES.map((option) => {
                        const selected = option.code === locale;

                        return (
                            <button
                                key={option.code}
                                type="button"
                                role="menuitemradio"
                                aria-checked={selected}
                                lang={option.intl}
                                className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-ink-800 ${selected ? 'text-text-1' : 'text-text-2'}`}
                                onClick={() => choose(option.code, close)}
                            >
                                <LanguageFlag locale={option} size={20} />
                                <span className="flex-1 font-medium">{option.label}</span>
                                {selected && <Check size={15} className="text-accent" aria-hidden="true" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </Popover>
    );
}
