import { describe, expect, it } from 'vitest';
import { centredCaptionX } from './ModToolsCaption';

describe('centredCaptionX', () => {
    it("keeps AIR's place for a heading that fits its box (or is still unmeasured)", () => {
        expect(centredCaptionX(0, 110, 60, 285)).toBe(110);
        expect(centredCaptionX(61, 110, 60, 285)).toBe(110);
        expect(centredCaptionX(118, 80, 120, 285)).toBe(80);
    });

    it('centres a heading clearly wider than its box in the column', () => {
        expect(centredCaptionX(190, 80, 120, 285)).toBe(47);
        expect(centredCaptionX(121, 95, 100, 285)).toBe(82);
    });

    it('never starts left of the column', () => {
        expect(centredCaptionX(300, 80, 120, 285)).toBe(0);
    });
});
