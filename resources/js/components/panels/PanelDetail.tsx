import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * A detail opened from a side panel's list (a coupon, a calendar event): beside
 * the panel, over the chart, on a desktop; the whole screen on a phone. Escape
 * closes it first and leaves the panel behind open.
 */
export function PanelDetail({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || document.querySelector('[role="dialog"][aria-modal="true"]')) return;

            event.stopPropagation();
            onClose();
        };
        window.addEventListener('keydown', onKey, true);

        return () => window.removeEventListener('keydown', onKey, true);
    }, [onClose]);

    return createPortal(
        <section
            aria-label={label}
            className="fixed inset-x-0 top-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-50 flex animate-fade flex-col bg-ink-900 land:right-auto land:bottom-0 land:left-[var(--phone-rail)] land:w-[min(400px,60vw)] land:border-r land:border-ink-800 lg:right-auto lg:bottom-9 lg:left-[416px] lg:z-40 lg:w-[440px] lg:border-r lg:border-ink-800 lg:shadow-[24px_0_48px_-24px_rgba(0,0,0,0.8)]"
        >
            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">{children}</div>
        </section>,
        document.body,
    );
}
