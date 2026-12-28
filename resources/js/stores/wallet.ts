import { router } from '@inertiajs/react';
import { create } from 'zustand';
import { api } from '@/lib/api';
import type { Environment, WalletSummary } from '@/lib/types';

/** This page's address without the choices that belong to the account being left. */
function currentUrl(): string {
    const url = new URL(window.location.href);
    url.searchParams.delete('conta');
    url.searchParams.delete('page');

    return url.pathname + url.search;
}

type WalletState = {
    summary: WalletSummary | null;
    set: (summary: WalletSummary | null) => void;
    refresh: () => Promise<void>;
    /** Changes the account every page shows, staying on this page or opening another. */
    select: (environment: Environment, url?: string) => Promise<void>;
};

/**
 * Display copy of the balance of the account the pages show, demo or real.
 * The server stays the source of truth: this store only holds values it returned.
 */
export const useWallet = create<WalletState>((set, get) => ({
    summary: null,
    set: (summary) => set({ summary }),
    refresh: async () => {
        const environment = get().summary?.environment;
        set({ summary: await api<WalletSummary>(environment ? `/wallet?environment=${environment}` : '/wallet') });
    },
    select: async (environment, url = currentUrl()) => {
        await api('/wallet/environment', { method: 'PUT', body: { environment } });
        // Every page holds lists and totals for one account, so reload it from scratch.
        router.visit(url, { preserveState: false, preserveScroll: true });
    },
}));
