import { describe, expect, it, vi } from 'vitest';
import type { AutoscaleInfo, IChartApi, SeriesAttachedParameter, Time } from 'lightweight-charts';
import { ChartCamera, SmoothRange } from './ChartCamera';

const FRAME_MS = 1000 / 60;
const WIDTH = 700;

/** A chart that applies a requested view right away, with the library's own arithmetic. */
function fakeChart() {
    const state = { spacing: 7, to: 100, lastBar: 90, autoScale: true, manual: { from: 0, to: 0 } };
    const timeScale = {
        width: () => WIDTH,
        scrollPosition: () => state.to - state.lastBar,
        options: () => ({ barSpacing: state.spacing, minBarSpacing: 0.5 }),
        getVisibleLogicalRange: () => ({ from: state.to - WIDTH / state.spacing + 1, to: state.to }),
        setVisibleLogicalRange: ({ from, to }: { from: number; to: number }) => {
            state.spacing = WIDTH / (to - from + 1);
            state.to = to;
        },
    };
    const priceScale = { options: () => ({ autoScale: state.autoScale, mode: 0 }), getVisibleRange: () => state.manual };

    return { state, chart: { timeScale: () => timeScale, priceScale: () => priceScale } as unknown as IChartApi };
}

const candleAt = (state: { spacing: number; to: number }, x: number) => state.to + 0.5 - (WIDTH - 1 - x) / state.spacing;

const wheel = (deltaX: number, deltaY: number, clientX = 0) => {
    vi.stubGlobal('WheelEvent', { DOM_DELTA_PAGE: 2, DOM_DELTA_LINE: 1 });
    vi.stubGlobal('navigator', { userAgent: 'test' });

    return { deltaX, deltaY, deltaMode: 0, clientX, cancelable: true, preventDefault: vi.fn() } as unknown as WheelEvent;
};

describe('SmoothRange', () => {
    it('shows the first range at once and glides to the next without a jump or an overshoot', () => {
        const range = new SmoothRange();
        expect(range.follow({ minValue: 0, maxValue: 100 })).toEqual({ minValue: 0, maxValue: 100 });

        const target = { minValue: 0, maxValue: 200 };
        let previous = 100;
        let largestStep = 0;
        range.follow(target);

        for (let frame = 0; frame < 60; frame++) {
            range.advance(FRAME_MS / 1000);
            const { maxValue } = range.follow(target);
            largestStep = Math.max(largestStep, maxValue - previous);
            expect(maxValue).toBeGreaterThanOrEqual(previous);
            expect(maxValue).toBeLessThanOrEqual(200);
            previous = maxValue;
        }

        expect(largestStep).toBeLessThan(13);
        expect(previous).toBe(200);
        expect(range.advance(FRAME_MS / 1000)).toBe(false);
    });

    it('lands in the same place on a slow screen', () => {
        const fast = new SmoothRange();
        const slow = new SmoothRange();
        [fast, slow].forEach((range) => {
            range.follow({ minValue: 0, maxValue: 100 });
            range.follow({ minValue: 50, maxValue: 100 });
        });

        for (let frame = 0; frame < 8; frame++) fast.advance(0.01);
        slow.advance(0.08);

        expect(slow.follow({ minValue: 50, maxValue: 100 }).minValue).toBeCloseTo(fast.follow({ minValue: 50, maxValue: 100 }).minValue, 6);
    });
});

describe('ChartCamera', () => {
    const info = (minValue: number, maxValue: number) => (): AutoscaleInfo => ({ priceRange: { minValue, maxValue } });

    it('asks for redraws only while the price axis is moving', () => {
        const { chart } = fakeChart();
        const camera = new ChartCamera(chart, () => undefined);
        const requestUpdate = vi.fn();
        camera.redrawHook.attached?.({ requestUpdate } as unknown as SeriesAttachedParameter<Time>);
        const provider = camera.autoscale('price');

        provider(info(0, 100));
        camera.advance(0);
        expect(requestUpdate).not.toHaveBeenCalled();

        expect(provider(info(0, 200))?.priceRange?.maxValue).toBe(100);
        camera.advance(FRAME_MS);
        expect(requestUpdate).toHaveBeenCalledOnce();

        camera.advance(10_000);
        requestUpdate.mockClear();
        camera.advance(10_016);
        expect(requestUpdate).not.toHaveBeenCalled();
        expect(provider(info(0, 200))?.priceRange?.maxValue).toBe(200);
    });

    it('fits other content and reduced motion without a transition', () => {
        const camera = new ChartCamera(fakeChart().chart, () => undefined);
        const provider = camera.autoscale('price');
        provider(info(0, 100));

        camera.showNextRangeAtOnce();
        expect(provider(info(5000, 6000))?.priceRange).toEqual({ minValue: 5000, maxValue: 6000 });

        camera.setAnimated(false);
        expect(provider(info(1, 2))?.priceRange).toEqual({ minValue: 1, maxValue: 2 });
    });

    it('starts from the scale set by hand when automatic scaling comes back', () => {
        const { state, chart } = fakeChart();
        const camera = new ChartCamera(chart, () => undefined);
        const provider = camera.autoscale('price');
        provider(info(0, 100));

        state.autoScale = false;
        state.manual = { from: -400, to: 400 };
        const requestUpdate = vi.fn();
        camera.redrawHook.attached?.({ requestUpdate } as unknown as SeriesAttachedParameter<Time>);
        camera.advance(0);
        expect(requestUpdate).not.toHaveBeenCalled();
        state.autoScale = true;

        expect(provider(info(0, 100))?.priceRange).toEqual({ minValue: -400, maxValue: 400 });
    });

    it('zooms with the wheel in small steps, keeping the candle under the cursor in place', () => {
        const { state, chart } = fakeChart();
        const onGlide = vi.fn();
        const camera = new ChartCamera(chart, onGlide);
        const candle = candleAt(state, 200);

        camera.onWheel(wheel(0, -100, 250), 50);
        expect(onGlide).toHaveBeenCalled();
        expect(state.spacing).toBe(7);

        for (let frame = 0; frame < 60; frame++) {
            const before = state.spacing;
            camera.advance(frame * FRAME_MS);
            expect(state.spacing / before).toBeLessThan(1.025);
            expect(candleAt(state, 200)).toBeCloseTo(candle, 6);
        }

        expect(state.spacing).toBeCloseTo(7.7, 6);
    });

    it('makes room for the candles about to come in, and only while the view moves', () => {
        const { state, chart } = fakeChart();
        const camera = new ChartCamera(chart, () => undefined);
        let now = 0;
        const run = (frames: number, barsPerFrame: number) => {
            for (let frame = 0; frame < frames; frame++) {
                state.to += barsPerFrame;
                camera.advance((now += FRAME_MS));
            }
        };

        run(3, 0);
        expect(camera.barsToFit()).toEqual({ from: state.to - 99, to: state.to });

        run(20, -2);
        expect(camera.barsToFit()?.from).toBeLessThan(state.to - 99 - 15);
        expect(camera.barsToFit()?.to).toBe(state.to);

        run(40, 0);
        expect(camera.barsToFit()?.from).toBe(state.to - 99);

        // Older history was added in front: every position shifts, but nothing moved.
        state.to += 500;
        state.lastBar += 500;
        run(1, 0);
        expect(camera.barsToFit()?.from).toBe(state.to - 99);
    });

    it('moves through time with a sideways wheel and stops when the chart is grabbed', () => {
        const { state, chart } = fakeChart();
        const camera = new ChartCamera(chart, () => undefined);

        camera.onWheel(wheel(-100, 0), 0);
        for (let frame = 0; frame < 60; frame++) camera.advance(frame * FRAME_MS);
        expect(state.to).toBeCloseTo(100 - 80 / 7, 4);

        camera.onWheel(wheel(-100, 0), 0);
        camera.stopGliding();
        const { to } = state;
        camera.advance(2000);
        expect(state.to).toBe(to);
    });
});
