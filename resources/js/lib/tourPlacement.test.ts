import { describe, expect, it } from 'vitest';
import { placeCard } from './tourPlacement';

const card = { width: 300, height: 180 };
const desktop = { width: 1280, height: 800 };
const phone = { width: 375, height: 700 };

describe('introduction card placement', () => {
    it('goes below a button in the header, pointing at its middle', () => {
        expect(placeCard({ left: 600, top: 10, width: 120, height: 40 }, card, desktop)).toEqual({ left: 510, top: 68, side: 'bottom', arrow: 150 });
    });

    it('goes above a button in the bottom bar and stays inside the screen', () => {
        expect(placeCard({ left: 6, top: 768, width: 90, height: 24 }, card, desktop)).toEqual({ left: 12, top: 570, side: 'top', arrow: 39 });
    });

    it('goes to the right of a tall column and to the left when there is no room', () => {
        expect(placeCard({ left: 76, top: 56, width: 264, height: 700 }, card, desktop)).toMatchObject({ left: 358, side: 'right' });
        expect(placeCard({ left: 1094, top: 400, width: 100, height: 124 }, card, desktop)).toMatchObject({ left: 776, side: 'left' });
    });

    it('lies over a target that fills the screen, without an arrow', () => {
        expect(placeCard({ left: 0, top: 105, width: 375, height: 539 }, card, phone)).toEqual({ left: 37.5, top: 446, side: null, arrow: 0 });
    });

    it('is centred without a target', () => {
        expect(placeCard(null, card, desktop)).toEqual({ left: 490, top: 310, side: null, arrow: 0 });
    });

    it('never leaves the top left corner of a screen smaller than the card', () => {
        expect(placeCard(null, card, { width: 200, height: 100 })).toMatchObject({ left: 12, top: 12 });
    });
});
