type Screen = { userAgent: string; pageWidth: number; screenWidth: number; screenHeight: number };

/**
 * Whether an iPhone browser already keeps the page clear of the camera cutout.
 * Safari lets the page reach both edges of a phone held sideways; Chrome moves
 * the whole page aside and may still report the cutout, which would leave the
 * same space empty twice. A page narrower than the screen was moved aside.
 */
export function isInsetByBrowser({ userAgent, pageWidth, screenWidth, screenHeight }: Screen): boolean {
    if (!/iPhone|iPod/.test(userAgent)) return false;

    // An iPhone reports its upright size even when it is held sideways.
    const isSideways = pageWidth > Math.min(screenWidth, screenHeight);

    return isSideways && pageWidth < Math.max(screenWidth, screenHeight) - 1;
}

/** Keeps the page's side margins (see --inset-left in app.css) right as the phone turns. */
export function watchScreenInsets(): void {
    const apply = () => {
        const inset = isInsetByBrowser({
            userAgent: navigator.userAgent,
            pageWidth: window.innerWidth,
            screenWidth: window.screen.width,
            screenHeight: window.screen.height,
        });
        document.documentElement.toggleAttribute('data-inset-by-browser', inset);
    };

    apply();
    window.addEventListener('resize', apply);
}
