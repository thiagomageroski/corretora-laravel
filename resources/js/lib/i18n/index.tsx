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

/** Each "{name}" in the message replaced by its value; placeholders without a value stay visible. */
function fill(message: string, values?: MessageValues): string {
    if (!values) return message;

    return message.replace(/\{(\w+)\}/g, (placeholder, name: string) => (name in values ? String(values[name]) : placeholder));
}

/** The message in the given language, with each "{name}" replaced by its value. */
export function translate(locale: Locale, key: MessageKey, values?: MessageValues): string {
    return fill(DICTIONARIES[locale][key] ?? ptBR[key], values);
}

/**
 * One text in every language, in the order of LOCALES: Portuguese, English, Spanish.
 * Screens of the platform keep their texts beside their code with defineMessages,
 * so each page only downloads its own and a missing translation fails the type check.
 */
export type Entry = readonly [ptBR: string, en: string, es: string];

export type Messages = Record<string, Entry>;

const LOCALE_INDEX: Record<Locale, 0 | 1 | 2> = { pt_BR: 0, en: 1, es: 2 };

export function defineMessages<const T extends Messages>(messages: T): T {
    return messages;
}

let activeLocale: Locale = DEFAULT_LOCALE;

/** Set from the page props before every render, for code that runs outside components. */
export function setActiveLocale(locale: Locale): void {
    activeLocale = locale;
}

export function getActiveLocale(): Locale {
    return activeLocale;
}

/** The BCP 47 tag of the active language, for Intl formatting of dates. */
export function activeIntl(): string {
    return localeInfo(activeLocale).intl;
}

/** Reads a message table in the active language, for stores, toasts and helpers outside components. */
export function translator<T extends Messages>(messages: T): (key: keyof T, values?: MessageValues) => string {
    return (key, values) => pick(messages[key], values);
}

/** An object whose `label` is read in the active language each time it is used. */
export function labelled<T extends object>(label: () => string, rest: T): T & { label: string } {
    return Object.defineProperty({ ...rest }, 'label', { get: label, enumerable: true }) as T & { label: string };
}

/** A market category's name in the active language; the catalog stores them in Portuguese. */
export function categoryName(code: string, fallback: string): string {
    const key = `category.${code}`;

    return isMessageKey(key) ? translate(activeLocale, key) : fallback;
}

/** An entry in the active language, for stores, toasts and helpers outside components. */
export function pick(entry: Entry, values?: MessageValues): string {
    return fill(entry[LOCALE_INDEX[activeLocale]], values);
}

/**
 * A `t` function for a screen's own messages, in the language of the page.
 * Components that call it render again when the language changes.
 */
export function useMessages<T extends Messages>(messages: T): (key: keyof T, values?: MessageValues) => string {
    const { locale } = useTranslation();
    const index = LOCALE_INDEX[locale];

    return (key, values) => fill(messages[key][index], values);
}

/**
 * Picks one of three versions of anything (text, JSX, lists) in the language
 * of the page. Long documents use it where a message table would only scatter
 * the prose away from its structure.
 */
export function useLocalized(): <T>(ptBR: T, en: T, es: T) => T {
    const { locale } = useTranslation();
    const index = LOCALE_INDEX[locale];

    return <T,>(ptBR: T, en: T, es: T): T => [ptBR, en, es][index];
}

/**
 * Renders a message whose "<tag>text</tag>" parts are drawn by the caller, so
 * a link or highlight can sit anywhere in the sentence, as each language needs.
 * A "<tag/>" marks where the caller puts a whole element of its own.
 */
export function rich(message: string, tags: Record<string, (chunk: string) => ReactNode>): ReactNode {
    const parts: ReactNode[] = [];
    const pattern = /<(\w+)\/>|<(\w+)>(.*?)<\/\2>/g;
    let cursor = 0;

    for (const match of message.matchAll(pattern)) {
        const [whole, emptyTag, wrappingTag, wrapped] = match;
        const tag = emptyTag ?? wrappingTag;
        const chunk = wrapped ?? '';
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
