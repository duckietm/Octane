import { describe, expect, it } from 'vitest';
import { areaCount, tileFill } from './selectors';

describe('areaCount', () => {
    it('is 0 for empty grid', () => {
        expect(areaCount([])).toBe(0);
    });

    it('counts every tile when none is blocked', () => {
        const grid = [
            [
                { h: 0, blocked: false },
                { h: 1, blocked: false }
            ],
            [
                { h: 2, blocked: false },
                { h: 3, blocked: false }
            ]
        ];
        expect(areaCount(grid)).toBe(4);
    });

    it('leaves blocked tiles out', () => {
        const grid = [
            [
                { h: 0, blocked: false },
                { h: 0, blocked: true }
            ],
            [
                { h: 2, blocked: false },
                { h: 3, blocked: false }
            ]
        ];
        expect(areaCount(grid)).toBe(3);
    });

    it('treats blocked tiles as non-tiles (per existing UI semantics)', () => {
        const grid = [
            [
                { h: 0, blocked: true },
                { h: 0, blocked: true },
                { h: 0, blocked: true }
            ],
            [
                { h: 0, blocked: false },
                { h: 1, blocked: false },
                { h: 0, blocked: true }
            ]
        ];
        expect(areaCount(grid)).toBe(2);
    });
});

describe('tileFill', () => {
    it('returns COLORMAP entry for non-blocked tile', () => {
        const fill = tileFill({ h: 0, blocked: false });
        expect(fill).toBe('#0065ff');
    });

    it('returns COLORMAP entry for blocked tile', () => {
        expect(tileFill({ h: 5, blocked: true })).toBe('#101010');
    });

    it('draws a tile with furni on it in the dull tone of its height', () => {
        const fill = tileFill({ h: 0, blocked: false, occupied: true });

        expect(fill).not.toBe('#0065ff');
        expect(fill).toBe(tileFill({ h: 0, blocked: false, occupied: true }));
        expect(fill).not.toBe(tileFill({ h: 10, blocked: false, occupied: true }));
    });
});
