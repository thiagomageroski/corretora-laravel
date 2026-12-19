import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { pick } from '@/lib/i18n';
import { COMMON } from '@/lib/i18n/common';

/**
 * The card that deposits and withdrawals open in, over the current page, so
 * the chart and whatever the person was looking at stay where they are.
 */
export function WalletDialog({
    open,
    onClose,
    label,
    icon,
    title,
    subtitle,
    footer,
    children,
}: {
    open: boolean;
    onClose: () => void;
    label: string;
    icon: ReactNode;
    title: ReactNode;
    subtitle?: ReactNode;
    footer?: ReactNode;
    children: ReactNode;
}) {
    useEffect(() => {
        if (!open) return;

        const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) return null;

    return createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 land:p-2">
            <button type="button" aria-label={pick(COMMON.close)} className="absolute inset-0 animate-fade cursor-default bg-black/65 backdrop-blur-[3px]" onClick={onClose} />
            <div role="dialog" aria-modal="true" aria-label={label} className="panel thin-scroll relative max-h-[calc(100dvh-2rem)] w-full max-w-[480px] land:max-h-[calc(100dvh-1rem)] animate-toast overflow-y-auto shadow-[var(--shadow-float)]">
                <header className="flex items-start justify-between gap-3 border-b border-ink-800 p-5 land:px-4 land:py-2.5">
                    <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-real-soft text-real">{icon}</span>
                        <div>
                            <h2 className="text-base font-bold">{title}</h2>
                            {subtitle && <p className="text-xs text-text-3">{subtitle}</p>}
                        </div>
                    </div>
                    <button type="button" aria-label={pick(COMMON.close)} className="grid size-9 shrink-0 place-items-center rounded-lg text-text-2 hover:bg-ink-800 hover:text-text-1" onClick={onClose}>
                        <X size={18} aria-hidden="true" />
                    </button>
                </header>

                <div className="p-5 land:p-4">{children}</div>

                {footer && <footer className="flex items-center gap-2 border-t border-ink-800 px-5 py-3 text-[11px] text-text-3">{footer}</footer>}
            </div>
        </div>,
        document.body,
    );
}
