import { usePage } from '@inertiajs/react';
import { Fragment, type ReactNode } from 'react';
import en from './en';
import es from './es';
import ptBR, { type MessageKey } from './pt_BR';

export type { MessageKey } from './pt_BR';

/**
 * The languages offered in the header, in the order they are listed. Codes match the server's
 * locales; `flag` names a file in public/asset-icons/flags.
 */
export const LOCALES = [
    { code: 'pt_BR', label: 'Português', short: 'PT', intl: 'pt-BR', flag: 'br' },
    { code: 'en', label: 'English', short: 'EN', intl: 'en-US', flag: 'us' },
    { code: 'es', label: 'Español', short: 'ES', intl: 'es-ES', flag: 'es' },
] as const;

export type Locale = (typeof LOCALES)[number]['code'];

export type LocaleInfo = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'pt_BR';

const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = { pt_BR: ptBR, en, es };

export type MessageValues = Record<string, string | number>;

export function isLocale(value: unknown): value is Locale {
    return LOCALES.some((locale) => locale.code === value);
}

export function isMessageKey(key: string): key is MessageKey {
    return key in ptBR;
}

export function localeInfo(locale: Locale): LocaleInfo {
    return LOCALES.find((item) => item.code === locale) ?? LOCALES[0];
}

/** The message in the given language, with each "{name}" replaced by its value. */
export function translate(locale: Locale, key: MessageKey, values?: MessageValues): string {
    const message = DICTIONARIES[locale][key] ?? ptBR[key];

    if (!values) return message;

    return message.replace(/\{(\w+)\}/g, (placeholder, name: string) => (name in values ? String(values[name]) : placeholder));
}

/**
 * Renders a message whose "<tag>text</tag>" parts are drawn by the caller, so
 * a link or highlight can sit anywhere in the sentence, as each language needs.
 */
export function rich(message: string, tags: Record<string, (chunk: string) => ReactNode>): ReactNode {
    const parts: ReactNode[] = [];
    const pattern = /<(\w+)>(.*?)<\/\1>/g;
    let cursor = 0;

    for (const match of message.matchAll(pattern)) {
        const [whole, tag, chunk] = match;
        const index = match.index ?? 0;
        const render = tags[tag];

        if (index > cursor) parts.push(message.slice(cursor, index));
        parts.push(<Fragment key={index}>{render ? render(chunk) : chunk}</Fragment>);
        cursor = index + whole.length;
    }

    if (cursor < message.length) parts.push(message.slice(cursor));

    return <>{parts}</>;
}

/**
 * The current language, from the page props the server shares, and a `t`
 * function bound to it.
 */
export function useTranslation() {
    const { props } = usePage<{ locale?: string }>();
    const locale: Locale = isLocale(props.locale) ? props.locale : DEFAULT_LOCALE;

    return {
        locale,
        /** The BCP 47 tag for Intl formatting, such as "pt-BR". */
        intl: localeInfo(locale).intl,
        t: (key: MessageKey, values?: MessageValues) => translate(locale, key, values),
    };
}
