import { describe, expect, it } from 'vitest';
import { getBorderImageOutsetEdges } from './chatBubbleMetrics';

describe('getBorderImageOutsetEdges', () => {
    it('reads the top and bottom edges of a four value outset', () => {
        expect(getBorderImageOutsetEdges('2px 0px 3px 0px')).toEqual({ top: 2, bottom: 3 });
    });

    it('mirrors the top edge onto the bottom for one and two value outsets', () => {
        expect(getBorderImageOutsetEdges('4px')).toEqual({ top: 4, bottom: 4 });
        expect(getBorderImageOutsetEdges('4px 9px')).toEqual({ top: 4, bottom: 4 });
    });

    it('reads the third value as the bottom edge of a three value outset', () => {
        expect(getBorderImageOutsetEdges('7px 7px 1px')).toEqual({ top: 7, bottom: 1 });
    });

    it('treats a unitless outset as zero because the bubble border width is zero', () => {
        expect(getBorderImageOutsetEdges('2 0 0 0')).toEqual({ top: 0, bottom: 0 });
    });

    it('falls back to no offset for an empty or missing value', () => {
        expect(getBorderImageOutsetEdges('')).toEqual({ top: 0, bottom: 0 });
        expect(getBorderImageOutsetEdges(undefined as unknown as string)).toEqual({ top: 0, bottom: 0 });
    });
});
