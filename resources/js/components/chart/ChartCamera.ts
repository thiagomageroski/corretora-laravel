import type { AutoscaleInfo, IChartApi, ISeriesPrimitive, SeriesAttachedParameter, Time } from 'lightweight-charts';

type PriceRange = { minValue: number; maxValue: number };
type Edge = { value: number; velocity: number };

/** How firmly the price axis is pulled to its new range, per second: quick to make room for candles, calmer to close in on them. */
const EXPAND_STIFFNESS = 20;
const CONTRACT_STIFFNESS = 9;
/** Below this share of the range's height the movement is over: far less than a pixel. */
const REST_FRACTION = 0.0002;
/** While the view moves, the axis already makes room for the candles arriving within this time. */
const LOOKAHEAD_SECONDS = 0.18;
const SPEED_SMOOTHING_MS = 40;
/** Time for a wheel or button movement to cover about two thirds of the way. */
const GLIDE_MS = 75;
const REST_ZOOM = 0.001;
const REST_PAN_PX = 0.25;
/** Same feel as the library's own wheel: 10% per notch, 80 px per sideways notch. */
const WHEEL_ZOOM_STEP = 0.1;
const WHEEL_PAN_PX = 80;

/** One frame of a critically damped spring: no overshoot, and the speed never jumps. Exact for any frame length. */
function springTo(edge: Edge, target: number, stiffness: number, seconds: number): void {
    const distance = edge.value - target;
    const drift = edge.velocity + stiffness * distance;
    const decay = Math.exp(-stiffness * seconds);

    edge.value = target + (distance + drift * seconds) * decay;
    edge.velocity = (edge.velocity - stiffness * drift * seconds) * decay;
}

/** The price range on screen, gliding to the one the visible candles ask for. */
export class SmoothRange {
    private min: Edge | null = null;
    private max: Edge | null = null;
    private target: PriceRange | null = null;

    /** Takes the range the candles need now and returns the one to show. The first one is shown as is. */
    follow(target: PriceRange): PriceRange {
        this.target = target;

        if (!this.min || !this.max) {
            this.place(target);

            return target;
        }

        return { minValue: this.min.value, maxValue: this.max.value };
    }

    /** Stays at this range until the candles ask for another one, which is then reached from here. */
    hold(range: PriceRange): void {
        this.place(range);
        this.target = null;
    }

    /** Forgets the range on screen, so the next one is shown without a transition. */
    reset(): void {
        this.min = null;
        this.max = null;
        this.target = null;
    }

    /** Moves on by one frame. Returns whether anything changed. */
    advance(seconds: number): boolean {
        const { min, max, target } = this;

        if (!min || !max || !target || (min.value === target.minValue && max.value === target.maxValue)) return false;

        springTo(min, target.minValue, target.minValue < min.value ? EXPAND_STIFFNESS : CONTRACT_STIFFNESS, seconds);
        springTo(max, target.maxValue, target.maxValue > max.value ? EXPAND_STIFFNESS : CONTRACT_STIFFNESS, seconds);

        const rest = (target.maxValue - target.minValue) * REST_FRACTION;
        const isAtRest = (edge: Edge, value: number) => Math.abs(edge.value - value) <= rest && Math.abs(edge.velocity) * GLIDE_MS <= rest * 1000;

        if (isAtRest(min, target.minValue) && isAtRest(max, target.maxValue)) {
            this.place(target);
        }

        return true;
    }

    private place(range: PriceRange): void {
        this.min = { value: range.minValue, velocity: 0 };
        this.max = { value: range.maxValue, velocity: 0 };
    }
}

/** Wheel movement in notches, evened out between browsers the way the chart library does it. */
function wheelNotches(event: WheelEvent): { x: number; y: number } {
    const isWindowsChrome = /Windows/.test(navigator.userAgent) && /Chrome/.test(navigator.userAgent);
    const speed = event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 120 : event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 32 : isWindowsChrome ? 1 / window.devicePixelRatio : 1;

    return { x: (event.deltaX * speed) / 100, y: (event.deltaY * speed) / 100 };
}

/**
 * Moves the view of the chart without steps. The library refits the price axis
 * in a single frame whenever a high or low enters or leaves the screen, and
 * zooms in fixed jumps; here both glide to where they are going.
 */
export class ChartCamera {
    private animate = true;
    private lastFrame: number | null = null;
    private ranges = new Map<string, SmoothRange>();
    private targetSpacing: number | null = null;
    private anchorX = 0;
    private pendingPan = 0;
    private requestUpdate: (() => void) | null = null;
    private edges: { left: number; right: number } | null = null;
    private leftSpeed = 0;
    private rightSpeed = 0;

    /** Attached to the price series: the cheapest way to ask the chart for a redraw. */
    readonly redrawHook: ISeriesPrimitive<Time> = {
        attached: ({ requestUpdate }: SeriesAttachedParameter<Time>) => {
            this.requestUpdate = requestUpdate;
        },
        detached: () => {
            this.requestUpdate = null;
        },
    };

    constructor(
        private chart: IChartApi,
        /** The view is about to move by itself, so following the live price must wait. */
        private onGlide: () => void,
    ) {}

    setAnimated(animate: boolean): void {
        this.animate = animate;
        this.lastFrame = null;

        if (!animate) {
            this.showNextRangeAtOnce();
        }
    }

    /**
     * An autoscale provider for one series. Series on the same axis keep their own
     * range; the axis joins them, so it moves as smoothly as each one does.
     */
    autoscale(key: string, adjust: (range: PriceRange) => PriceRange = (range) => range): (original: () => AutoscaleInfo | null) => AutoscaleInfo | null {
        const range = new SmoothRange();
        this.ranges.set(key, range);

        return (original) => {
            const info = original();

            if (!info?.priceRange) {
                range.reset();

                return info;
            }

            const target = adjust(info.priceRange);

            return { ...info, priceRange: this.animate ? range.follow(target) : target };
        };
    }

    /**
     * The candles the price axis should fit, as positions in the series: those on
     * screen plus, while the view moves, the ones about to come in.
     */
    barsToFit(): { from: number; to: number } | null {
        const visible = this.chart.timeScale().getVisibleLogicalRange();

        if (!visible || !this.animate) return visible;

        const most = visible.to - visible.from;

        return {
            from: visible.from - Math.min(most, Math.max(0, -this.leftSpeed) * LOOKAHEAD_SECONDS),
            to: visible.to + Math.min(most, Math.max(0, this.rightSpeed) * LOOKAHEAD_SECONDS),
        };
    }

    /** For new content, such as another asset: gliding from the old prices would make no sense. */
    showNextRangeAtOnce(): void {
        this.edges = null;
        this.leftSpeed = 0;
        this.rightSpeed = 0;
        this.ranges.forEach((range) => range.reset());
    }

    /** Zooms around a point of the chart; the right edge when none is given. */
    zoom(factor: number, anchorX: number = this.chart.timeScale().width()): void {
        const timeScale = this.chart.timeScale();
        const options = timeScale.options();

        this.anchorX = anchorX;
        this.targetSpacing = Math.min(timeScale.width() / 2, Math.max(options.minBarSpacing, (this.targetSpacing ?? options.barSpacing) * factor));
        this.glide();
    }

    /** Replaces the library's wheel handling: up and down zoom around the cursor, sideways moves through time. */
    onWheel(event: WheelEvent, chartLeft: number): void {
        const notches = wheelNotches(event);

        if (notches.x === 0 && notches.y === 0) return;

        if (event.cancelable) {
            event.preventDefault();
        }

        if (notches.x !== 0) {
            this.pendingPan += notches.x * WHEEL_PAN_PX;
            this.glide();
        }

        if (notches.y !== 0) {
            const width = this.chart.timeScale().width();

            this.zoom(1 - Math.sign(notches.y) * Math.min(1, Math.abs(notches.y)) * WHEEL_ZOOM_STEP, Math.min(width, Math.max(1, event.clientX - chartLeft)));
        }
    }

    /** Someone took hold of the chart: whatever was still gliding stops there. */
    stopGliding(): void {
        this.targetSpacing = null;
        this.pendingPan = 0;
    }

    /** Runs at the start of every animation frame. */
    advance(now: number): void {
        const elapsedMs = this.lastFrame === null ? 1000 / 60 : Math.max(0, now - this.lastFrame);
        this.lastFrame = now;

        if (!this.animate) return;

        this.moveView(1 - Math.exp(-elapsedMs / GLIDE_MS));
        this.startFromManualScale();

        let moved = this.measureSpeed(elapsedMs);
        this.ranges.forEach((range) => {
            moved = range.advance(elapsedMs / 1000) || moved;
        });

        if (moved) {
            this.requestUpdate?.();
        }
    }

    /** How fast each side of the view travels, in candles per second. Counted from the latest one, so loading older history is no movement. */
    private measureSpeed(elapsedMs: number): boolean {
        const timeScale = this.chart.timeScale();
        const right = timeScale.scrollPosition();
        const left = right - timeScale.width() / timeScale.options().barSpacing;
        const previous = this.edges;
        this.edges = { left, right };

        if (!previous || elapsedMs === 0) return false;

        const share = 1 - Math.exp(-elapsedMs / SPEED_SMOOTHING_MS);
        this.leftSpeed += (((left - previous.left) * 1000) / elapsedMs - this.leftSpeed) * share;
        this.rightSpeed += (((right - previous.right) * 1000) / elapsedMs - this.rightSpeed) * share;

        // Slower than a few candles per second there is nothing to look ahead for.
        if (Math.max(Math.abs(this.leftSpeed), Math.abs(this.rightSpeed)) * LOOKAHEAD_SECONDS >= 1) return true;

        const wasMoving = this.leftSpeed !== 0 || this.rightSpeed !== 0;
        this.leftSpeed = 0;
        this.rightSpeed = 0;

        return wasMoving;
    }

    private glide(): void {
        this.onGlide();

        if (!this.animate) {
            this.moveView(1);
        }
    }

    /** Covers this share of what is left of a zoom or sideways movement. */
    private moveView(share: number): void {
        if (this.targetSpacing === null && this.pendingPan === 0) return;

        const timeScale = this.chart.timeScale();
        const range = timeScale.getVisibleLogicalRange();
        const width = timeScale.width();

        if (!range || width === 0) {
            this.stopGliding();

            return;
        }

        const spacing = timeScale.options().barSpacing;
        let nextSpacing = spacing;

        if (this.targetSpacing !== null) {
            const remaining = Math.log(this.targetSpacing / spacing);
            const isLastStep = share >= 1 || Math.abs(remaining) < REST_ZOOM;

            nextSpacing = isLastStep ? this.targetSpacing : spacing * Math.exp(remaining * share);
            this.targetSpacing = isLastStep ? null : this.targetSpacing;
        }

        const pan = Math.abs(this.pendingPan) < REST_PAN_PX ? this.pendingPan : this.pendingPan * share;
        this.pendingPan -= pan;

        // The candle under the anchor keeps its place while the spacing changes.
        const to = range.to + (width - 1 - this.anchorX) * (1 / nextSpacing - 1 / spacing) + pan / nextSpacing;
        const from = to - width / nextSpacing + 1;

        if (from <= to) {
            timeScale.setVisibleLogicalRange({ from, to });
        }
    }

    /** While the price axis is set by hand, the automatic range waits exactly there, so switching back glides too. */
    private startFromManualScale(): void {
        const priceScale = this.chart.priceScale('right');
        const options = priceScale.options();

        if (options.autoScale) return;

        const range = options.mode <= 1 ? priceScale.getVisibleRange() : null;

        this.ranges.forEach((smooth, key) => {
            if (!key.startsWith('price')) return;

            if (range) {
                smooth.hold({ minValue: range.from, maxValue: range.to });
            } else {
                smooth.reset();
            }
        });
    }
}
