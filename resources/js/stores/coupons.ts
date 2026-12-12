import { create } from 'zustand';
import { api } from '@/lib/api';

type CouponsState = {
    /** Coupons in Promoção waiting to be used, for the dot on the rail. */
    waiting: number;
    set: (waiting: number) => void;
    refresh: () => Promise<void>;
};

export const useCoupons = create<CouponsState>((set) => ({
    waiting: 0,
    set: (waiting) => set({ waiting }),
    refresh: async () => {
        try {
            const { count } = await api<{ count: number }>('/promotions/waiting');
            set({ waiting: count });
        } catch {
            // Keep the last count; the next page or panel load corrects it.
        }
    },
}));
