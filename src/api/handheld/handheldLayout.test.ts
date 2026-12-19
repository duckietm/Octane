import { describe, expect, it } from 'vitest';
import { type HandheldEnvironment, isMobileUserAgent, parseHandheldForce, resolveHandheldLayout, resolveKeyboardInset } from './handheldLayout';

const phone = (overrides: Partial<HandheldEnvironment> = {}): HandheldEnvironment => ({
    width: 390,
    height: 844,
    coarsePointer: true,
    finePointerAttached: false,
    enabled: true,
    forced: null,
    ...overrides
});

describe('resolveHandheldLayout', () => {
    it('takes a phone-sized touch screen for a phone, in both orientations', () => {
        expect(resolveHandheldLayout(phone())).toEqual({ active: true, orientation: 'portrait' });
        expect(resolveHandheldLayout(phone({ width: 844, height: 390 }))).toEqual({ active: true, orientation: 'landscape' });
    });

    it('keeps the desktop layout for a mouse, also in a narrow browser window', () => {
        expect(resolveHandheldLayout(phone({ coarsePointer: false, width: 400, height: 700 })).active).toBe(false);
    });

    it('keeps the desktop layout for a touch screen with a mouse attached', () => {
        expect(resolveHandheldLayout(phone({ finePointerAttached: true })).active).toBe(false);
    });

    it("takes a phone simulator (phone user agent, the computer's mouse) for a phone when the window is phone sized", () => {
        const simulator = phone({ coarsePointer: false, finePointerAttached: true, mobileUserAgent: true });

        expect(resolveHandheldLayout(simulator)).toEqual({ active: true, orientation: 'portrait' });
        expect(resolveHandheldLayout({ ...simulator, width: 1920, height: 1080 }).active).toBe(false);
        expect(resolveHandheldLayout({ ...simulator, forced: 'off' }).active).toBe(false);
        expect(resolveHandheldLayout({ ...simulator, enabled: false }).active).toBe(false);
    });

    it('keeps the desktop layout on tablets and touch laptops', () => {
        expect(resolveHandheldLayout(phone({ width: 820, height: 1180 })).active).toBe(false);
        expect(resolveHandheldLayout(phone({ width: 1366, height: 500 })).active).toBe(false);
    });

    it('is off for the whole hotel when the configuration key is false, even when forced on', () => {
        expect(resolveHandheldLayout(phone({ enabled: false })).active).toBe(false);
        expect(resolveHandheldLayout(phone({ enabled: false, forced: 'on' })).active).toBe(false);
    });

    it('follows a forced choice over the measurement', () => {
        expect(resolveHandheldLayout(phone({ forced: 'off' })).active).toBe(false);
        expect(resolveHandheldLayout(phone({ coarsePointer: false, width: 1920, height: 1080, forced: 'on' }))).toEqual({
            active: true,
            orientation: 'landscape'
        });
    });

    it('does not take an unmeasured (0 x 0) window for a phone', () => {
        expect(resolveHandheldLayout(phone({ width: 0, height: 0 })).active).toBe(false);
    });
});

describe('parseHandheldForce', () => {
    it('reads on / off / auto and ignores anything else', () => {
        expect(parseHandheldForce('on')).toBe('on');
        expect(parseHandheldForce(' OFF ')).toBe('off');
        expect(parseHandheldForce('1')).toBe('on');
        expect(parseHandheldForce('auto')).toBe('auto');
        expect(parseHandheldForce('phone')).toBeUndefined();
        expect(parseHandheldForce(null)).toBeUndefined();
    });
});

describe('resolveKeyboardInset', () => {
    it('measures the covered part while a text field has the focus', () => {
        expect(resolveKeyboardInset({ layoutHeight: 844, visualHeight: 500, visualOffsetTop: 0, textFieldFocused: true })).toBe(344);
        expect(resolveKeyboardInset({ layoutHeight: 844, visualHeight: 500, visualOffsetTop: 40, textFieldFocused: true })).toBe(304);
    });

    it('ignores browser chrome moving and a shrunk viewport without a focused field', () => {
        expect(resolveKeyboardInset({ layoutHeight: 844, visualHeight: 790, visualOffsetTop: 0, textFieldFocused: true })).toBe(0);
        expect(resolveKeyboardInset({ layoutHeight: 844, visualHeight: 500, visualOffsetTop: 0, textFieldFocused: false })).toBe(0);
    });
});

describe('isMobileUserAgent', () => {
    it('knows a phone by the client hint or by its user agent', () => {
        expect(isMobileUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36', true)).toBe(true);
        expect(isMobileUserAgent('Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36')).toBe(true);
        expect(isMobileUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1')).toBe(
            true
        );
    });

    it('does not take a computer for a phone', () => {
        expect(isMobileUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36', false)).toBe(false);
        expect(isMobileUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15')).toBe(false);
        expect(isMobileUserAgent(null)).toBe(false);
        expect(isMobileUserAgent(undefined, null)).toBe(false);
    });
});
