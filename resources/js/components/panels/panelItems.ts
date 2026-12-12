import { BriefcaseBusiness, ChartNoAxesCombined, History, Medal, TicketPercent, Trophy, Wallet, type LucideIcon } from 'lucide-react';
import type { PanelKey } from '@/stores/sidePanel';

export type PanelItem = { key: Exclude<PanelKey, 'more'>; label: string; title: string; icon: LucideIcon };

/** Every container the rail opens, in rail order. */
export const PANEL_ITEMS: PanelItem[] = [
    { key: 'portfolio', label: 'Portfólio', title: 'Portfólio', icon: BriefcaseBusiness },
    { key: 'history', label: 'Histórico', title: 'Histórico de trading', icon: History },
    { key: 'wallet', label: 'Carteira', title: 'Carteira', icon: Wallet },
    { key: 'promotions', label: 'Promoção', title: 'Promoções', icon: TicketPercent },
    { key: 'tournaments', label: 'Torneios', title: 'Torneios', icon: Trophy },
    { key: 'analysis', label: 'Análise', title: 'Calendário econômico', icon: ChartNoAxesCombined },
    { key: 'leaders', label: 'Líderes', title: 'Tabela de líderes', icon: Medal },
];
