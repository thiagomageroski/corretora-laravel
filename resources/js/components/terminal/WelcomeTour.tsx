import { router, usePage } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '@/lib/api';
import { formatCents } from '@/lib/format';
import { defineMessages, useMessages } from '@/lib/i18n';
import { placeCard, type Box, type Placement, type Side } from '@/lib/tourPlacement';
import type { SharedProps } from '@/lib/types';
import { useSidePanel } from '@/stores/sidePanel';

const MESSAGES = defineMessages({
    accountTitle: ['Você está na conta demo', 'You are on the demo account', 'Estás en la cuenta demo'],
    accountText: [
        'Aqui o saldo é virtual, feito para você treinar. Quando quiser operar com dinheiro de verdade, troque para a conta real neste botão.',
        'The balance here is virtual, made for you to practice. When you want to trade real money, switch to the real account with this button.',
        'Aquí el saldo es virtual, para que practiques. Cuando quieras operar con dinero real, cambia a la cuenta real con este botón.',
    ],
    assetTitle: ['Seletor de ativos', 'Asset selector', 'Selector de activos'],
    assetText: [
        'Clique no nome do ativo para ver todos os que estão disponíveis e trocar o gráfico.',
        'Click the asset name to see everything available and switch the chart.',
        'Haz clic en el nombre del activo para ver todos los disponibles y cambiar el gráfico.',
    ],
    listTitle: ['Escolha um ativo', 'Choose an asset', 'Elige un activo'],
    listText: [
        'Esta é a lista de ativos. Busque pelo nome, filtre por categoria e marque com a estrela os seus favoritos.',
        'This is the asset list. Search by name, filter by category and star your favorites.',
        'Esta es la lista de activos. Busca por nombre, filtra por categoría y marca con la estrella tus favoritos.',
    ],
    toolsTitle: ['Ferramentas do gráfico', 'Chart tools', 'Herramientas del gráfico'],
    toolsText: [
        'Nesta área você muda o tipo e o período do gráfico, adiciona indicadores e faz desenhos.',
        'In this area you change the chart type and period, add indicators and draw.',
        'En esta área cambias el tipo y el período del gráfico, agregas indicadores y dibujas.',
    ],
    tradeTitle: ['Faça sua primeira operação', 'Make your first trade', 'Haz tu primera operación'],
    tradeText: [
        'Acha que o preço vai subir? Clique em CALL. Acha que vai cair? Clique em PUT. Treine na conta demo, sem usar dinheiro de verdade.',
        'Think the price will go up? Click CALL. Think it will go down? Click PUT. Practice on the demo account, without using real money.',
        '¿Crees que el precio subirá? Haz clic en CALL. ¿Crees que bajará? Haz clic en PUT. Practica en la cuenta demo, sin usar dinero real.',
    ],
    depositTitle: ['Depósito via PIX', 'Deposit with PIX', 'Depósito por PIX'],
    depositText: [
        'Para operar na conta real, clique em Depositar, escolha o valor e pague com o QR Code ou o PIX copia e cola no app do seu banco. O saldo entra assim que o pagamento é confirmado. O mínimo é {min}.',
        'To trade on the real account, click Deposit, choose the amount and pay with the QR Code or the PIX code in your bank app. The balance arrives as soon as the payment is confirmed. The minimum is {min}.',
        'Para operar en la cuenta real, haz clic en Depositar, elige el monto y paga con el código QR o el código PIX en la app de tu banco. El saldo entra en cuanto se confirma el pago. El mínimo es {min}.',
    ],
    supportTitle: ['Suporte', 'Support', 'Soporte'],
    supportText: [
        'Ficou com alguma dúvida? Fale com a gente pelo chat de suporte, a qualquer hora.',
        'Any questions? Talk to us in the support chat, at any time.',
        '¿Tienes alguna duda? Habla con nosotros por el chat de soporte, a cualquier hora.',
    ],
    supportTextPhone: [
        'Ficou com alguma dúvida? Toque em Mais e depois em Suporte para falar com a gente pelo chat, a qualquer hora.',
        'Any questions? Tap More and then Support to talk to us in the chat, at any time.',
        '¿Tienes alguna duda? Toca Más y luego Soporte para hablar con nosotros por el chat, a cualquier hora.',
    ],
    progress: ['{step} de {total}', '{step} of {total}', '{step} de {total}'],
    next: ['Próximo', 'Next', 'Siguiente'],
    finish: ['Começar a negociar', 'Start trading', 'Empezar a operar'],
    close: ['Fechar tutorial', 'Close tutorial', 'Cerrar tutorial'],
});

export type TourStep = 'account' | 'asset' | 'list' | 'tools' | 'trade' | 'deposit' | 'support';

const STEPS: TourStep[] = ['account', 'asset', 'list', 'tools', 'trade', 'deposit', 'support'];

/** How far the highlight goes beyond the element. */
const PADDING = 6;

const ARROW_STYLE: Record<Side, string> = {
    right: '-left-1.5 -translate-y-1/2',
    left: '-right-1.5 -translate-y-1/2',
    bottom: '-top-1.5 -translate-x-1/2',
    top: '-bottom-1.5 -translate-x-1/2',
};

type Layout = { target: Box | null; placement: Placement };

/** The marked element on screen; the phone and desktop versions both exist, one of them hidden. */
function visibleTarget(step: TourStep): DOMRect | null {
    for (const element of document.querySelectorAll(`[data-tour="${step}"]`)) {
        const rect = element.getBoundingClientRect();

        if (rect.width > 0 && rect.height > 0) return rect;
    }

    return null;
}

/**
 * The introduction to the trading screen: the page darkens and a card walks
 * through its main parts. The server offers it once, on a new account's first
 * visit, and it is marked as seen as soon as it appears.
 */
export default function WelcomeTour({ show, onStep }: { show: boolean; onStep: (step: TourStep | null) => void }) {
    const [index, setIndex] = useState<number | null>(show ? 0 : null);

    useEffect(() => {
        if (!show) return;

        // A container left open would cover the parts being shown.
        useSidePanel.getState().close();
        void api('/account/tour', { method: 'POST' }).catch(() => undefined);
        // Also clears it from the browser's history, so going back does not show it again.
        router.replaceProp('showTour', false);
    }, [show]);

    const step = index === null ? null : STEPS[index];

    useLayoutEffect(() => onStep(step), [step, onStep]);

    if (index === null) return null;

    return <TourCard index={index} onNext={() => setIndex(index + 1 < STEPS.length ? index + 1 : null)} onClose={() => setIndex(null)} />;
}

function TourCard({ index, onNext, onClose }: { index: number; onNext: () => void; onClose: () => void }) {
    const t = useMessages(MESSAGES);
    const { realAccount } = usePage<SharedProps>().props;
    const step = STEPS[index];
    const isLast = index === STEPS.length - 1;
    const overlay = useRef<HTMLDivElement>(null);
    const card = useRef<HTMLDivElement>(null);
    const nextButton = useRef<HTMLButtonElement>(null);
    const [layout, setLayout] = useState<Layout | null>(null);

    const measure = useCallback(() => {
        if (!overlay.current || !card.current) return;

        // The interface size preference zooms the page: convert to the overlay's own pixels.
        const screen = { width: overlay.current.offsetWidth, height: overlay.current.offsetHeight };
        const scale = overlay.current.getBoundingClientRect().width / screen.width || 1;
        const rect = visibleTarget(step);
        // Kept inside the screen, so the outline of an element at its edge stays visible.
        const left = rect ? Math.max(2, rect.left / scale - PADDING) : 0;
        const top = rect ? Math.max(2, rect.top / scale - PADDING) : 0;
        const target = rect && {
            left,
            top,
            width: Math.min(screen.width - 2, rect.right / scale + PADDING) - left,
            height: Math.min(screen.height - 2, rect.bottom / scale + PADDING) - top,
        };
        const next: Layout = { target, placement: placeCard(target, { width: card.current.offsetWidth, height: card.current.offsetHeight }, screen) };

        setLayout((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    }, [step]);

    // Followed frame by frame: the asset list slides in, and the page can be resized.
    useLayoutEffect(() => {
        let frame = 0;
        const follow = () => {
            measure();
            frame = requestAnimationFrame(follow);
        };
        follow();

        return () => cancelAnimationFrame(frame);
    }, [measure]);

    const isPlaced = layout !== null;

    useEffect(() => {
        if (isPlaced) nextButton.current?.focus({ preventScroll: true });
    }, [index, isPlaced]);

    // The page behind cannot be reached by mouse, keyboard or screen reader meanwhile.
    useEffect(() => {
        const page = document.getElementById('app');
        page?.setAttribute('inert', '');

        return () => page?.removeAttribute('inert');
    }, []);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            // Keeps the trading shortcuts quiet while the introduction is open.
            event.stopImmediatePropagation();

            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey, true);

        return () => window.removeEventListener('keydown', onKey, true);
    }, [onClose]);

    const isPhone = !window.matchMedia('(min-width: 1024px)').matches;
    const text = step === 'support' && isPhone ? t('supportTextPhone') : t(`${step}Text`, { min: formatCents(realAccount?.deposit_limits.min_cents ?? 0) });
    const target = layout?.target;
    const placement = layout?.placement;
    // The first card appears in place; the next ones slide from one element to the other.
    const slide = index > 0 ? 'transition-all duration-300 ease-out motion-reduce:transition-none' : '';

    return createPortal(
        <div ref={overlay} className={`fixed inset-0 z-[80] animate-fade overflow-hidden ${target ? '' : 'bg-black/70'}`}>
            {target && (
                <div
                    className={`absolute rounded-xl border-2 border-accent shadow-[0_0_0_200vmax_rgb(0_0_0/0.7)] ${slide}`}
                    style={{ left: target.left, top: target.top, width: target.width, height: target.height }}
                    aria-hidden="true"
                />
            )}
            <div
                ref={card}
                role="dialog"
                aria-modal="true"
                aria-labelledby="tour-title"
                aria-describedby="tour-text"
                className={`absolute w-[300px] max-w-[calc(100vw-24px)] land:w-[340px] rounded-2xl bg-accent p-4 text-on-accent shadow-[var(--shadow-float)] ${slide}`}
                style={{ left: placement?.left ?? 0, top: placement?.top ?? 0, visibility: layout ? 'visible' : 'hidden' }}
            >
                {placement?.side && (
                    <span
                        className={`absolute size-3 rotate-45 bg-accent ${ARROW_STYLE[placement.side]}`}
                        style={placement.side === 'right' || placement.side === 'left' ? { top: placement.arrow } : { left: placement.arrow }}
                        aria-hidden="true"
                    />
                )}
                <div className="relative">
                    <button type="button" aria-label={t('close')} title={t('close')} className="absolute -top-1.5 -right-1.5 grid size-8 place-items-center rounded-lg transition-colors hover:bg-on-accent/10" onClick={onClose}>
                        <X size={17} aria-hidden="true" />
                    </button>
                    <div aria-live="polite">
                        <h2 id="tour-title" className="pr-7 text-[13px] leading-snug font-extrabold tracking-wide uppercase">
                            {t(`${step}Title`)}
                        </h2>
                        <p id="tour-text" className="mt-1.5 text-[13px] leading-relaxed font-medium">
                            {text}
                        </p>
                    </div>
                    <div className="mt-3.5 flex items-center justify-between gap-3">
                        <span className="numeric text-[12px] font-semibold">{t('progress', { step: index + 1, total: STEPS.length })}</span>
                        <button ref={nextButton} type="button" className="h-9 rounded-lg bg-on-accent px-4 text-[13px] font-bold text-accent transition-opacity hover:opacity-85" onClick={onNext}>
                            {isLast ? t('finish') : t('next')}
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body,
    );
}
