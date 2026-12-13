import { ChartNoAxesCombined, CircleHelp, History, Medal, TicketPercent, Trophy, type LucideIcon } from 'lucide-react';
import type { PanelKey } from '@/stores/sidePanel';

export type PanelItem = { key: Exclude<PanelKey, 'more'>; label: string; title: string; icon: LucideIcon };

/** Every container the rail opens, in rail order, after Negociar. */
export const PANEL_ITEMS: PanelItem[] = [
    { key: 'history', label: 'Histórico', title: 'Histórico de trading', icon: History },
    { key: 'promotions', label: 'Promoção', title: 'Promoções', icon: TicketPercent },
    { key: 'tournaments', label: 'Torneios', title: 'Torneios', icon: Trophy },
    { key: 'analysis', label: 'Análise', title: 'Calendário econômico', icon: ChartNoAxesCombined },
    { key: 'leaders', label: 'Líderes', title: 'Tabela de líderes', icon: Medal },
    { key: 'help', label: 'Ajuda', title: 'Central de ajuda', icon: CircleHelp },
];
