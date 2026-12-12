import { Link } from '@inertiajs/react';
import { ChevronRight, LayoutDashboard, ReceiptText } from 'lucide-react';
import { useCoupons } from '@/stores/coupons';
import { useSidePanel } from '@/stores/sidePanel';
import { PanelShell } from './PanelShell';
import { PANEL_ITEMS } from './panelItems';

/**
 * On a phone the bottom bar has room for four entries; this lists every
 * container and the full pages behind them.
 */
export function MorePanel() {
    const open = useSidePanel((state) => state.open);
    const close = useSidePanel((state) => state.close);
    const couponsWaiting = useCoupons((state) => state.waiting);

    return (
        <PanelShell title="Menu">
            <ul className="grid grid-cols-3 gap-2 p-3">
                {PANEL_ITEMS.map((item) => (
                    <li key={item.key}>
                        <button type="button" className="relative flex aspect-[1.15] w-full flex-col items-center justify-center gap-2 rounded-xl bg-ink-800 text-[12px] font-semibold text-text-2 transition-colors hover:bg-ink-700 hover:text-text-1" onClick={() => open(item.key)}>
                            <item.icon size={22} className="text-accent" aria-hidden="true" />
                            {item.label}
                            {item.key === 'promotions' && couponsWaiting > 0 && (
                                <span className="numeric absolute top-2 right-2 grid h-4 min-w-4 place-items-center rounded-full bg-up px-1 text-[9.5px] leading-none font-bold text-ink-950" aria-label={`${couponsWaiting} cupom(ns) para usar`}>
                                    {couponsWaiting > 9 ? '9+' : couponsWaiting}
                                </span>
                            )}
                        </button>
                    </li>
                ))}
            </ul>

            <div className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-wide text-text-3 uppercase">Páginas</div>
            <ul className="px-1.5 pb-3">
                {[
                    { href: '/dashboard', label: 'Painel da conta', icon: LayoutDashboard },
                    { href: '/carteira', label: 'Carteira e extrato', icon: ReceiptText },
                ].map((page) => (
                    <li key={page.href}>
                        <Link href={page.href} className="flex items-center gap-3 rounded-lg px-2 py-3 text-[13.5px] font-semibold hover:bg-ink-800" onClick={close}>
                            <page.icon size={18} className="text-text-3" aria-hidden="true" />
                            <span className="flex-1">{page.label}</span>
                            <ChevronRight size={16} className="text-text-3" aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>
        </PanelShell>
    );
}
