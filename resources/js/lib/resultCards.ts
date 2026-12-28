export type ResultCardTarget = {
    /** Where the trade was decided: its expiry time and its closing price. */
    x: number;
    y: number;
    width: number;
    height: number;
};

/** `side` is where the card sits from its point; `arrow` is the arrow's height in the card, null when the point is not beside it. */
export type ResultCardPlacement = { left: number; top: number; side: 'right' | 'left'; arrow: number | null };

/** Space between the closing point and the card, where the arrow goes. */
const GAP = 14;
/** Smallest distance from a card to the edge of the chart and to other cards. */
const EDGE = 6;
/** Keeps the arrow clear of the card's rounded corners. */
const ARROW_INSET = 10;

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, Math.max(min, max)));
}

/**
 * Where each result card goes beside the point its trade was decided at: to
 * the right, or to the left when there is no room before the price axis. Cards
 * of trades that end together are moved up or down so they do not cover each
 * other; earlier cards keep their place. A point outside the visible time gets
 * no card.
 */
export function placeResultCards(targets: ResultCardTarget[], paneWidth: number, paneHeight: number): (ResultCardPlacement | null)[] {
    const placed: { left: number; top: number; right: number; bottom: number }[] = [];

    return targets.map(({ x, y, width, height }) => {
        if (x < 0 || x > paneWidth) return null;

        const side = x + GAP + width + EDGE > paneWidth && x - GAP - width >= EDGE ? 'left' : 'right';
        const left = side === 'right' ? x + GAP : x - GAP - width;
        const lowest = paneHeight - height - EDGE;
        const wanted = clamp(y - height / 2, EDGE, lowest);
        const neighbours = placed.filter((card) => left < card.right + EDGE && left + width + EDGE > card.left);
        const isFree = (top: number) => top >= EDGE && top <= lowest && neighbours.every((card) => top >= card.bottom + EDGE || top + height + EDGE <= card.top);
        const top =
            [wanted, ...neighbours.flatMap((card) => [card.bottom + EDGE, card.top - EDGE - height])]
                .filter(isFree)
                .sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0] ?? wanted;

        placed.push({ left, top, right: left + width, bottom: top + height });

        return { left, top, side, arrow: y >= top && y <= top + height ? clamp(y - top, ARROW_INSET, height - ARROW_INSET) : null };
    });
}
