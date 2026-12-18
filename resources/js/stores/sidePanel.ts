import { router } from '@inertiajs/react';
import { create } from 'zustand';

export type PanelKey = 'history' | 'promotions' | 'tournaments' | 'analysis' | 'leaders' | 'help' | 'support' | 'more';

type SidePanelState = {
    panel: PanelKey | null;
    /** The asset on the chart, so panels such as the analysis can follow it. */
    chartAssetId: number | null;
    toggle: (panel: PanelKey) => void;
    open: (panel: PanelKey) => void;
    close: () => void;
    setChartAsset: (assetId: number | null) => void;
};

/**
 * Which container is open beside the rail. It lives outside the pages, so a
 * container stays open while the person moves between them.
 */
export const useSidePanel = create<SidePanelState>((set) => ({
    panel: null,
    chartAssetId: null,
    toggle: (panel) => set((state) => ({ panel: state.panel === panel ? null : panel })),
    open: (panel) => set({ panel }),
    close: () => set({ panel: null }),
    setChartAsset: (chartAssetId) => set({ chartAssetId }),
}));

/**
 * Show an asset on the chart: switch it in place on the trading screen, or go
 * there with the asset chosen.
 */
export function openAssetOnChart(assetId: number): void {
    // On a phone the container covers the chart, so step out of the way.
    if (window.matchMedia('(max-width: 1023px)').matches) useSidePanel.getState().close();

    if (window.location.pathname.startsWith('/negociar')) {
        window.dispatchEvent(new CustomEvent('select-asset', { detail: { assetId } }));
    } else {
        router.visit(`/negociar?asset=${assetId}`);
    }
}

/**
 * Open the deposit dialog, optionally with a bonus coupon already applied.
 */
export function openDeposit(coupon: string | null = null): void {
    window.dispatchEvent(new CustomEvent('open-deposit', { detail: { coupon } }));
}

/**
 * Open the withdrawal card, the counterpart of the deposit dialog.
 */
export function openWithdraw(): void {
    window.dispatchEvent(new CustomEvent('open-withdraw'));
}
