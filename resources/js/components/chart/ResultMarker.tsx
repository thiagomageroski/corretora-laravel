import { X } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { formatCents, formatSignedCents, RESULT_LABELS } from '@/lib/format';
import { defineMessages, translator } from '@/lib/i18n';
import { placeResultCards, type ResultCardTarget } from '@/lib/resultCards';
import type { Position } from '@/lib/types';

const MESSAGES = defineMessages({
    title: ['Resultado (L/P)', 'Result (P/L)', 'Resultado (G/P)'],
    refunded: ['Valor devolvido', 'Amount refunded', 'Monto devuelto'],
    close: ['Fechar resultado', 'Close result', 'Cerrar resultado'],
});
const t = translator(MESSAGES);

type Tone = { card: string; entrance: string; arrowRight: string; arrowLeft: string; line: string; fill: string };

/** Opaque enough for the white text to stay readable over the candles. */
const TONES: Record<'won' | 'lost' | 'neutral', Tone> = {
    won: { entrance: 'animate-result-won', card: 'border-up/70 bg-[#14694e]/90', arrowRight: 'border-r-[#1c8162]', arrowLeft: 'border-l-[#1c8162]', line: 'border-up', fill: 'bg-up' },
    lost: { entrance: 'animate-result-lost', card: 'border-down/70 bg-[#8e2c3c]/90', arrowRight: 'border-r-[#ab3b4d]', arrowLeft: 'border-l-[#ab3b4d]', line: 'border-down', fill: 'bg-down' },
    neutral: { entrance: 'animate-pop', card: 'border-white/25 bg-[#3a3a40]/90', arrowRight: 'border-r-[#55555c]', arrowLeft: 'border-l-[#55555c]', line: 'border-text-3', fill: 'bg-text-3' },
};

const toneOf = (position: Position): Tone => TONES[position.result === 'won' || position.result === 'lost' ? position.result : 'neutral'];

export type ResultMarkerNodes = {
    line: HTMLElement;
    span: HTMLElement;
    entry: HTMLElement;
    exit: HTMLElement;
    card: HTMLElement;
    arrowRight: HTMLElement;
    arrowLeft: HTMLElement;
    width: number;
    height: number;
};

export function resultMarkerNodes(root: HTMLElement): ResultMarkerNodes {
    const part = (name: string) => root.querySelector(`[data-part="${name}"]`) as HTMLElement;

    return { line: part('line'), span: part('span'), entry: part('entry'), exit: part('exit'), card: part('card'), arrowRight: part('arrow-right'), arrowLeft: part('arrow-left'), width: 0, height: 0 };
}

/** The chart's own conversions, for the frame being drawn. */
export type ResultMarkerScale = {
    paneWidth: number;
    paneHeight: number;
    toX: (unixSeconds: number) => number | null;
    toY: (price: number) => number | null;
};

const show = (node: HTMLElement, visible: boolean) => {
    node.style.visibility = visible ? 'visible' : 'hidden';
};

/** Moves every result to where its trade is on the chart in this frame. */
export function placeResultMarkers(results: Position[], nodesById: Map<number, ResultMarkerNodes>, { paneWidth, paneHeight, toX, toY }: ResultMarkerScale): void {
    const drawn: { nodes: ResultMarkerNodes; target: ResultCardTarget }[] = [];

    for (const position of results) {
        const nodes = nodesById.get(position.id);

        if (!nodes) continue;

        /* The size never changes, but it is unknown while the chart is in a hidden tab. */
        if (nodes.width === 0) {
            nodes.width = nodes.card.offsetWidth;
            nodes.height = nodes.card.offsetHeight;
        }

        const entryX = toX(new Date(position.opened_at).getTime() / 1000);
        const exitX = toX(new Date(position.expires_at).getTime() / 1000);
        const entryY = toY(Number(position.entry_price));
        /* A refunded trade may have no closing price; it is shown at its entry. */
        const exitY = position.close_price === null ? entryY : toY(Number(position.close_price));
        const inTime = (x: number | null): x is number => x !== null && x >= 0 && x <= paneWidth;
        const inPrice = (y: number | null): y is number => y !== null && y >= 0 && y <= paneHeight;

        const lineVisible = inTime(exitX);
        show(nodes.line, lineVisible);

        if (lineVisible) {
            nodes.line.style.transform = `translateX(${exitX}px)`;
            nodes.line.style.height = `${paneHeight}px`;
        }

        const from = Math.max(entryX ?? 0, 0);
        const to = Math.min(exitX ?? 0, paneWidth);
        const spanVisible = inPrice(entryY) && to > from;
        show(nodes.span, spanVisible);

        if (spanVisible) {
            nodes.span.style.transform = `translate(${from}px, ${entryY}px)`;
            nodes.span.style.width = `${to - from}px`;
        }

        const entryVisible = inTime(entryX) && inPrice(entryY);
        show(nodes.entry, entryVisible);

        if (entryVisible) {
            nodes.entry.style.transform = `translate(${entryX}px, ${entryY}px)`;
        }

        const exitVisible = inTime(exitX) && inPrice(exitY);
        show(nodes.exit, exitVisible);

        if (exitVisible) {
            nodes.exit.style.transform = `translate(${exitX}px, ${exitY}px)`;
        }

        if (exitX === null || exitY === null) {
            show(nodes.card, false);
        } else {
            drawn.push({ nodes, target: { x: exitX, y: exitY, width: nodes.width, height: nodes.height } });
        }
    }

    placeResultCards(
        drawn.map(({ target }) => target),
        paneWidth,
        paneHeight,
    ).forEach((placement, index) => {
        const { nodes } = drawn[index];

        show(nodes.card, placement !== null);

        if (!placement) return;

        nodes.card.style.transform = `translate(${placement.left}px, ${placement.top}px)`;

        for (const [arrow, side] of [
            [nodes.arrowRight, 'right'],
            [nodes.arrowLeft, 'left'],
        ] as const) {
            arrow.style.display = placement.arrow !== null && placement.side === side ? '' : 'none';
            arrow.style.top = `${placement.arrow ?? 0}px`;
        }
    });
}

/** Sparks thrown from the closing point of a won trade: direction in degrees and distance in pixels. */
const SPARKS = Array.from({ length: 14 }, (_, index) => ({ angle: (index * 360) / 14 + (index % 3) * 7, distance: 34 + (index % 4) * 13, isWhite: index % 3 === 0 }));

const COUNT_UP_MS = 750;

/** The amount, counting from zero up to its value. The final text holds the width, so the card never changes size. */
function CountedAmount({ cents, animated }: { cents: number; animated: boolean }) {
    const [shown, setShown] = useState(animated ? 0 : cents);

    useEffect(() => {
        if (!animated) {
            setShown(cents);

            return;
        }

        let handle = 0;
        const start = performance.now();
        const step = (now: number) => {
            const progress = Math.min(1, Math.max(0, (now - start) / COUNT_UP_MS));
            setShown(Math.round(cents * (1 - (1 - progress) ** 3)));

            if (progress < 1) handle = requestAnimationFrame(step);
        };
        handle = requestAnimationFrame(step);

        return () => cancelAnimationFrame(handle);
    }, [cents, animated]);

    return (
        <span className="relative inline-block">
            <span className="invisible">{formatSignedCents(cents)}</span>
            <span className="absolute inset-0">{formatSignedCents(shown)}</span>
        </span>
    );
}

/**
 * How a trade ended, drawn on the chart: its entry, the moment it was decided
 * and a card with the profit or loss. The chart positions the parts.
 */
export default function ResultMarker({ position, showStake, animated, onDismiss }: { position: Position; showStake: boolean; animated: boolean; onDismiss: () => void }) {
    const tone = toneOf(position);
    const cents = position.result_cents ?? 0;
    const isRefund = position.result === 'voided';
    const isDecided = position.result === 'won' || position.result === 'lost';

    return (
        <>
            <div data-part="line" className={`invisible absolute top-0 left-0 w-0 border-l ${tone.line}`} aria-hidden="true" />
            <div data-part="span" className={`invisible absolute top-0 left-0 h-0 border-t ${tone.line}`} aria-hidden="true" />
            <div data-part="entry" className="invisible absolute top-0 left-0" aria-hidden="true">
                <span className={`absolute -top-1 -left-1 size-2 rounded-full ring-2 ring-[#0c0c0d] ${tone.fill}`} />
                {showStake && <span className={`numeric absolute right-2.5 -translate-y-1/2 rounded px-1.5 text-[11px] leading-[18px] font-semibold whitespace-nowrap text-white ${tone.card}`}>{formatCents(position.stake_cents)}</span>}
            </div>
            <div data-part="exit" className="invisible absolute top-0 left-0" aria-hidden="true">
                {animated && isDecided && <span className={`absolute -top-2 -left-2 size-4 animate-result-ring rounded-full border-2 ${tone.line}`} />}
                {animated &&
                    position.result === 'won' &&
                    SPARKS.map(({ angle, distance, isWhite }) => (
                        <span
                            key={angle}
                            className={`absolute -top-[2px] -left-[2px] size-1 animate-result-spark rounded-full ${isWhite ? 'bg-white' : tone.fill}`}
                            style={{ '--spark-angle': `${angle}deg`, '--spark-distance': `${distance}px` } as CSSProperties}
                        />
                    ))}
                <span className={`absolute -top-[5px] -left-[5px] size-2.5 rounded-full border-2 bg-white ${tone.line}`} />
            </div>
            <div data-part="card" className="invisible absolute top-0 left-0 z-10" role="group" aria-label={`${position.symbol}: ${RESULT_LABELS[position.result ?? ''] ?? ''} ${formatSignedCents(cents)}`}>
                <div className={`pointer-events-auto relative rounded-lg border py-1.5 pr-8 pl-3 whitespace-nowrap text-white shadow-[0_8px_24px_-8px_rgba(0,0,0,0.9)] backdrop-blur-sm ${tone.card} ${animated ? tone.entrance : ''}`}>
                    {animated && isDecided && (
                        <>
                            <span className={`pointer-events-none absolute -inset-px animate-result-glow rounded-lg ${position.result === 'won' ? 'shadow-[0_0_26px_4px_var(--color-up)]' : 'shadow-[0_0_26px_4px_var(--color-down)]'}`} aria-hidden="true" />
                            {position.result === 'won' && (
                                <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg" aria-hidden="true">
                                    <span className="absolute inset-y-0 left-0 w-1/2 animate-result-shine bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                                </span>
                            )}
                        </>
                    )}
                    <span data-part="arrow-right" className={`absolute right-full -translate-y-1/2 border-y-[6px] border-r-[7px] border-y-transparent ${tone.arrowRight}`} aria-hidden="true" />
                    <span data-part="arrow-left" className={`absolute left-full -translate-y-1/2 border-y-[6px] border-l-[7px] border-y-transparent ${tone.arrowLeft}`} aria-hidden="true" />
                    <div className="text-[10px] leading-4 font-semibold tracking-wide text-white/85 uppercase">{isRefund ? t('refunded') : t('title')}</div>
                    <div className="numeric text-[17px] leading-6 font-bold">{isRefund ? formatCents(position.returned_cents ?? position.stake_cents) : <CountedAmount cents={cents} animated={animated} />}</div>
                    <button type="button" aria-label={t('close')} title={t('close')} onClick={onDismiss} className="absolute top-0 right-0 flex size-8 items-center justify-center rounded-lg text-white/80 hover:text-white">
                        <X size={14} aria-hidden="true" />
                    </button>
                </div>
            </div>
        </>
    );
}
