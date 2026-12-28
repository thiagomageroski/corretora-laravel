import { createInertiaApp } from '@inertiajs/react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { DEFAULT_LOCALE, isLocale, localeInfo, setActiveLocale } from '@/lib/i18n';
import { watchScreenInsets } from '@/lib/screenInsets';
import type { SharedProps } from '@/lib/types';
import { usePreferences } from '@/stores/preferences';

watchScreenInsets();

const pages = import.meta.glob<{ default: ComponentType }>('./pages/**/*.tsx');

createInertiaApp({
    title: (title) => (title ? `${title} · FastBroker` : 'FastBroker'),
    resolve: async (name) => {
        const page = pages[`./pages/${name}.tsx`];

        if (!page) {
            throw new Error(`Page not found: ${name}`);
        }

        return (await page()).default;
    },
    setup({ el, App, props }) {
        createRoot(el).render(
            <App {...props}>
                {({ Component, props: pageProps, key }) => {
                    /* Applied before the page renders, because pages format dates while rendering. */
                    const shared = pageProps as unknown as SharedProps;
                    usePreferences.getState().seed(shared.preferences, shared.auth?.user?.id);
                    /* The server sets it on the first load; a language switch only reloads the page props. */
                    const locale = isLocale(shared.locale) ? shared.locale : DEFAULT_LOCALE;
                    setActiveLocale(locale);
                    document.documentElement.lang = localeInfo(locale).intl;

                    return <Component key={key} {...pageProps} />;
                }}
            </App>,
        );
    },
    progress: { color: '#c6f24e', showSpinner: false },
});
