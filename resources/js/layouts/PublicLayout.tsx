import { Link, usePage } from '@inertiajs/react';
import { LogIn } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { CookieNotice } from '@/components/legal/CookieNotice';
import { LanguageSwitcher, Logo } from '@/components/ui';
import { rich, useTranslation, type MessageKey } from '@/lib/i18n';
import { LEGAL_DOCUMENTS } from '@/lib/legal';
import { samePageSection, scrollToSection } from '@/lib/smoothScroll';
import type { SharedProps } from '@/lib/types';

const SECTIONS: { href: string; labelKey: MessageKey }[] = [
    { href: '/#mercados', labelKey: 'nav.markets' },
    { href: '/#como-funciona', labelKey: 'nav.howItWorks' },
    { href: '/#plataforma', labelKey: 'nav.platform' },
    { href: '/#pix', labelKey: 'nav.deposits' },
];

export default function PublicLayout({ children }: { children: ReactNode }) {
    const { auth, appName } = usePage<SharedProps>().props;
    const { t } = useTranslation();
    const [scrolled, setScrolled] = useState(false);

    // Solid header once the page moves, so content never shows through it.
    useEffect(() => {
        const update = () => setScrolled(window.scrollY > 8);
        update();
        window.addEventListener('scroll', update, { passive: true });

        return () => window.removeEventListener('scroll', update);
    }, []);

    // Links to a section of this page ("Saiba mais", the header and footer menus) glide instead of jumping.
    useEffect(() => {
        const onClick = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

            const anchor = (event.target as Element | null)?.closest?.('a[href]');
            const section = anchor ? samePageSection(anchor.getAttribute('href') ?? '', window.location.pathname) : null;

            if (section && scrollToSection(section)) {
                event.preventDefault();
            }
        };

        document.addEventListener('click', onClick);

        return () => document.removeEventListener('click', onClick);
    }, []);

    const footerLink = (href: string) => (chunk: string) => (
        <Link href={href} className="underline hover:text-text-1">
            {chunk}
        </Link>
    );

    return (
        <div className="min-h-dvh bg-ink-950">
            <header
                className={`sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-300 ${scrolled ? 'border-ink-800 bg-ink-950/95 shadow-[0_12px_32px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl' : 'border-transparent bg-transparent'}`}
            >
                <div className="mx-auto grid h-[68px] max-w-6xl grid-cols-[auto_1fr_auto] items-center px-4 sm:gap-4 sm:px-6">
                    <Link href="/" aria-label={t('nav.home', { app: appName })}>
                        <Logo />
                    </Link>
                    <nav className="hidden items-center justify-center gap-1 text-[14px] font-medium text-text-2 md:flex" aria-label={t('nav.sections')}>
                        {SECTIONS.map((section) => (
                            <a key={section.href} href={section.href} className="rounded-xl px-3.5 py-2 transition-colors hover:bg-white/[0.05] hover:text-text-1">
                                {t(section.labelKey)}
                            </a>
                        ))}
                    </nav>
                    <nav className="col-start-3 flex items-center gap-1.5 sm:gap-2" aria-label={t('nav.account')}>
                        <LanguageSwitcher />
                        {auth.user ? (
                            <Link href="/negociar" className="btn btn-primary btn-sm">
                                {t('nav.trade')}
                            </Link>
                        ) : (
                            <>
                                <Link href="/login" className="btn btn-ghost btn-sm max-sm:!px-2.5">
                                    <LogIn size={15} className="hidden sm:block" aria-hidden="true" />
                                    {t('nav.login')}
                                </Link>
                                {/* The narrowest phones have no room for it; the sign-in page and the home page also lead there. */}
                                <Link href="/register" className="btn btn-primary btn-sm max-[379px]:hidden max-sm:!px-2.5">
                                    {t('nav.register')}
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>

            {children}

            <footer className="border-t border-ink-800 bg-gradient-to-b from-ink-900 to-ink-950">
                <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
                    <div className="grid gap-10 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
                        <div>
                            <Logo />
                            <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-text-2">{rich(t('footer.slogan'), { accent: (chunk) => <span className="text-accent">{chunk}</span> })}</p>
                        </div>
                        <nav aria-label={t('footer.platform')} className="flex flex-col gap-3 text-[13px] text-text-2">
                            <span className="font-bold text-text-1">{t('footer.platform')}</span>
                            {SECTIONS.map((section) => (
                                <a key={section.href} href={section.href} className="hover:text-text-1">
                                    {t(section.labelKey)}
                                </a>
                            ))}
                        </nav>
                        <nav aria-label={t('footer.policies')} className="flex flex-col gap-3 text-[13px] text-text-2">
                            <span className="font-bold text-text-1">{t('footer.policies')}</span>
                            {LEGAL_DOCUMENTS.map((document) => (
                                <Link key={document.href} href={document.href} className="hover:text-text-1">
                                    {t(document.labelKey)}
                                </Link>
                            ))}
                        </nav>
                        <nav aria-label={t('footer.account')} className="flex flex-col gap-3 text-[13px] text-text-2">
                            <span className="font-bold text-text-1">{t('footer.account')}</span>
                            <Link href="/login" className="hover:text-text-1">
                                {t('footer.signIn')}
                            </Link>
                            <Link href="/register" className="text-accent hover:text-accent-strong">
                                {t('nav.register')}
                            </Link>
                        </nav>
                    </div>

                    <div className="mt-12 border-t border-ink-800 pt-8 text-[12px] leading-relaxed text-text-3">
                        <p className="font-semibold text-text-2">{t('footer.riskTitle')}</p>
                        <p className="mt-2">{rich(t('footer.riskText'), { risks: footerLink('/riscos'), terms: footerLink('/termos'), privacy: footerLink('/privacidade') })}</p>
                        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <span>{t('footer.rights', { year: new Date().getFullYear(), app: appName })}</span>
                            <span>
                                {rich(t('footer.charts'), {
                                    link: (chunk) => (
                                        <a href="https://www.tradingview.com/" className="underline hover:text-text-1" rel="noreferrer" target="_blank">
                                            {chunk}
                                        </a>
                                    ),
                                })}
                            </span>
                        </div>
                    </div>
                </div>
            </footer>

            <CookieNotice />
        </div>
    );
}
