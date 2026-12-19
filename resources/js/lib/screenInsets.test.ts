import { describe, expect, it } from 'vitest';
import { isInsetByBrowser } from './screenInsets';

const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) CriOS/159.0', screenWidth: 440, screenHeight: 956 };

describe('camera cutout margins', () => {
    it('drops them when the browser already moved the page aside', () => {
        expect(isInsetByBrowser({ ...iphone, pageWidth: 825 })).toBe(true);
    });

    it('keeps them when the page reaches both edges of the screen', () => {
        expect(isInsetByBrowser({ ...iphone, pageWidth: 956 })).toBe(false);
    });

    it('leaves an upright phone alone', () => {
        expect(isInsetByBrowser({ ...iphone, pageWidth: 440 })).toBe(false);
    });

    it('leaves other devices alone', () => {
        expect(isInsetByBrowser({ userAgent: 'Mozilla/5.0 (Linux; Android 16)', pageWidth: 867, screenWidth: 915, screenHeight: 412 })).toBe(false);
    });
});
