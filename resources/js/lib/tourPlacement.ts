export type Box = { left: number; top: number; width: number; height: number };

export type Size = { width: number; height: number };

export type Side = 'right' | 'left' | 'bottom' | 'top';

/** `side` is where the card sits from its target; null means it lies over it, with no arrow. */
export type Placement = { left: number; top: number; side: Side | null; arrow: number };

/** Space between the target and the card, where the arrow goes. */
const GAP = 18;
/** Smallest distance from the card to the edge of the screen. */
const EDGE = 12;
/** Keeps the arrow clear of the card's rounded corners. */
const ARROW_INSET = 22;

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(value, Math.max(min, max)));
}

/**
 * Where the introduction's card goes beside the element it explains: on the
 * first side with room for all of it, kept inside the screen, with the arrow
 * pointing at the middle of the element. Without a target it is centred.
 */
export function placeCard(target: Box | null, card: Size, screen: Size): Placement {
    const maxLeft = screen.width - card.width - EDGE;
    const maxTop = screen.height - card.height - EDGE;

    if (!target) {
        return { left: clamp((screen.width - card.width) / 2, EDGE, maxLeft), top: clamp((screen.height - card.height) / 2, EDGE, maxTop), side: null, arrow: 0 };
    }

    const right = target.left + target.width;
    const bottom = target.top + target.height;
    const middleX = target.left + target.width / 2;
    const middleY = target.top + target.height / 2;
    const left = clamp(middleX - card.width / 2, EDGE, maxLeft);
    const top = clamp(middleY - card.height / 2, EDGE, maxTop);
    const arrowX = clamp(middleX - left, ARROW_INSET, card.width - ARROW_INSET);
    const arrowY = clamp(middleY - top, ARROW_INSET, card.height - ARROW_INSET);

    // A wide, short target (a button in a bar) reads best with the card below or above it.
    const order: Side[] = target.width > target.height ? ['bottom', 'top', 'right', 'left'] : ['right', 'left', 'bottom', 'top'];
    const placements: Record<Side, { fits: boolean; placement: Placement }> = {
        right: { fits: right + GAP <= maxLeft, placement: { left: right + GAP, top, side: 'right', arrow: arrowY } },
        left: { fits: target.left - GAP - card.width >= EDGE, placement: { left: target.left - GAP - card.width, top, side: 'left', arrow: arrowY } },
        bottom: { fits: bottom + GAP <= maxTop, placement: { left, top: bottom + GAP, side: 'bottom', arrow: arrowX } },
        top: { fits: target.top - GAP - card.height >= EDGE, placement: { left, top: target.top - GAP - card.height, side: 'top', arrow: arrowX } },
    };
    const side = order.find((candidate) => placements[candidate].fits);

    // The target fills the screen (the asset list on a phone): lie over its lower part.
    return side ? placements[side].placement : { left: clamp((screen.width - card.width) / 2, EDGE, maxLeft), top: clamp(bottom - card.height - GAP, EDGE, maxTop), side: null, arrow: 0 };
}
