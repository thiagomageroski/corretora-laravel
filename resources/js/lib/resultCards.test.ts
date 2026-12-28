import { describe, expect, it } from 'vitest';
import { placeResultCards } from '@/lib/resultCards';

const card = { width: 130, height: 50 };

describe('placeResultCards', () => {
    it('sits to the right of the closing point with the arrow at its height', () => {
        expect(placeResultCards([{ x: 400, y: 200, ...card }], 1000, 500)).toEqual([{ left: 414, top: 175, side: 'right', arrow: 25 }]);
    });

    it('moves to the left when the price axis leaves no room', () => {
        const [placement] = placeResultCards([{ x: 950, y: 200, ...card }], 1000, 500);

        expect(placement).toMatchObject({ side: 'left', left: 806 });
    });

    it('hides the card once its time leaves the visible area', () => {
        expect(placeResultCards([{ x: -1, y: 200, ...card }, { x: 1001, y: 200, ...card }], 1000, 500)).toEqual([null, null]);
    });

    it('stays inside the chart and drops the arrow when the price is out of view', () => {
        const [above, below] = placeResultCards([{ x: 200, y: -80, ...card }, { x: 600, y: 900, ...card }], 1000, 500);

        expect(above).toMatchObject({ top: 6, arrow: null });
        expect(below).toMatchObject({ top: 444, arrow: null });
    });

    it('keeps cards of trades that end together from covering each other', () => {
        const placements = placeResultCards(
            [0, 1, 2].map((index) => ({ x: 400 + index, y: 200, ...card })),
            1000,
            500,
        );
        const tops = placements.map((placement) => placement?.top ?? 0).sort((a, b) => a - b);

        expect(placements[0]?.top).toBe(175);
        expect(tops[1] - tops[0]).toBeGreaterThanOrEqual(card.height);
        expect(tops[2] - tops[1]).toBeGreaterThanOrEqual(card.height);
    });
});
