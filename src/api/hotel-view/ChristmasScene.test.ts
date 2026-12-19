import { describe, expect, it } from 'vitest';
import {
    CHRISTMAS_BULB_COLORS,
    CHRISTMAS_FLAKE_PIXELS,
    CHRISTMAS_PIXEL_COLORS,
    CHRISTMAS_TREE_PIXELS,
    christmasAuroraColumn,
    christmasBulbBrightness,
    christmasDimColor,
    christmasDriftGrowth,
    christmasFlakeCount,
    christmasGarland,
    christmasGust,
    christmasIciclePixels,
    christmasIcicles,
    christmasPixelPositions,
    christmasPixelRuns,
    christmasPresentPixels,
    christmasSleigh,
    christmasSnowBankHeights,
    christmasSnowColumn,
    christmasSnowGlints,
    christmasSwagDrop,
    christmasWind,
    createChristmasFlake,
    createChristmasGlitter,
    outlineChristmasPixels,
    stepChristmasFlake,
    stepChristmasGlitter
} from './ChristmasScene';

/** A repeatable stand-in for Math.random. */
const seeded = (seed = 1) => {
    let state = seed;

    return () => {
        state = (state * 16807) % 2147483647;

        return (state - 1) / 2147483646;
    };
};

describe('Christmas snow', () => {
    it('gives a bigger view more flakes, within 40 and 240, and a fifth with reduced motion', () => {
        expect(christmasFlakeCount(0, 600)).toBe(0);
        expect(christmasFlakeCount(320, 200)).toBe(40);
        expect(christmasFlakeCount(1400, 700)).toBe(140);
        expect(christmasFlakeCount(4000, 2000)).toBe(240);
        expect(christmasFlakeCount(1400, 700, true)).toBe(28);
    });

    it('starts a new flake above the top, or anywhere on the view at the start', () => {
        const random = seeded(7);

        for (let index = 0; index < 50; index++) {
            const falling = createChristmasFlake(800, 600, random);
            const anywhere = createChristmasFlake(800, 600, random, true);

            expect(falling.y).toBeLessThan(0);
            expect(anywhere.y).toBeGreaterThanOrEqual(0);
            expect(anywhere.y).toBeLessThanOrEqual(600);
            expect([0, 1, 2]).toContain(falling.depth);
            expect(falling.x).toBeGreaterThanOrEqual(0);
            expect(falling.x).toBeLessThanOrEqual(800);
        }
    });

    it('makes near flakes bigger and quicker than far ones', () => {
        const random = seeded(3);
        const flakes = Array.from({ length: 400 }, () => createChristmasFlake(800, 600, random));
        const far = flakes.filter((flake) => flake.depth === 0);
        const near = flakes.filter((flake) => flake.depth === 2);

        expect(Math.max(...far.map((flake) => flake.radius))).toBeLessThanOrEqual(Math.min(...near.map((flake) => flake.radius)));
        expect(Math.max(...far.map((flake) => flake.speed))).toBeLessThan(Math.min(...near.map((flake) => flake.speed)));
    });

    it('lets a flake fall, wraps it around the sides and says when it left at the bottom', () => {
        const flake = { x: 400, y: 100, radius: 2, speed: 50, sway: 0, swaySpeed: 1, phase: 0, depth: 1, alpha: 1 };

        expect(stepChristmasFlake(flake, 1, 0, 800, 600)).toBe(true);
        expect(flake.y).toBe(150);

        flake.x = -10;
        stepChristmasFlake(flake, 0, 0, 800, 600);
        expect(flake.x).toBeGreaterThan(780);

        flake.y = 600;
        expect(stepChristmasFlake(flake, 1, 0, 800, 600)).toBe(false);
    });
});

describe('Christmas lights', () => {
    it('hangs swags between hooks across the width, bulbs between the hooks in turning colours', () => {
        const garland = christmasGarland(900);

        expect(garland.swags).toHaveLength(5);
        expect(garland.hooks).toHaveLength(6);
        expect(garland.hooks[5].x).toBe(900);
        expect(garland.bulbs.length).toBeGreaterThan(20);
        expect(garland.bulbs.slice(0, 5).map((bulb) => bulb.color)).toEqual([...CHRISTMAS_BULB_COLORS]);

        for (const bulb of garland.bulbs) {
            expect(bulb.y).toBeGreaterThan(6);
            expect(bulb.y).toBeLessThanOrEqual(6 + 26);
            expect(garland.hooks.some((hook) => hook.x === bulb.x)).toBe(false);
        }
    });

    it('lets the wire hang deepest in the middle of a swag', () => {
        expect(christmasSwagDrop(0, 26)).toBe(0);
        expect(christmasSwagDrop(0.5, 26)).toBe(26);
        expect(christmasSwagDrop(1, 26)).toBe(0);
        expect(christmasGarland(0).bulbs).toEqual([]);
    });

    it('keeps every bulb between dim and full, and lit with reduced motion', () => {
        for (let time = 0; time < 30; time += 0.37) {
            for (let index = 0; index < 10; index++) {
                const brightness = christmasBulbBrightness(index, time);

                expect(brightness).toBeGreaterThanOrEqual(0.25);
                expect(brightness).toBeLessThanOrEqual(1);
            }
        }

        expect(christmasBulbBrightness(3, 17.2, true)).toBe(1);
    });

    it('blinks every other bulb in turn in its third pattern', () => {
        const time = 16.1;

        expect(christmasBulbBrightness(0, time)).not.toBe(christmasBulbBrightness(1, time));
        expect(christmasBulbBrightness(0, time)).toBe(christmasBulbBrightness(2, time));
    });
});

describe('Christmas snow drift and sleigh', () => {
    it('piles the snow bank up in round mounds on a low base', () => {
        const heights = christmasSnowBankHeights(700, seeded(11));

        expect(heights).toHaveLength(700);
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(5);
        expect(Math.max(...heights)).toBeLessThanOrEqual(19);
        expect(heights.every(Number.isInteger)).toBe(true);
        // Round, not jagged: neighbouring columns differ by a few pixels at most.
        expect(Math.max(...heights.slice(1).map((value, column) => Math.abs(value - heights[column])))).toBeLessThanOrEqual(6);
    });

    it('paints a column white on its crest, shaded where it falls away, blue at the ground', () => {
        const flat = christmasSnowColumn([10, 10, 10, 10, 10], 2);

        expect(flat[0]).toEqual({ from: 0, to: 1, color: 'w' });
        expect(flat.at(-1)).toEqual({ from: 9, to: 10, color: 'D' });
        expect(flat.map((run) => run.color)).toContain('v');
        expect(flat.map((run) => run.to - run.from).reduce((sum, size) => sum + size, 0)).toBe(10);

        const falling = christmasSnowColumn([14, 13, 12, 11, 10, 9, 8, 7], 3);

        expect(falling[0]).toEqual({ from: 0, to: 1, color: 'i' });
        expect(falling[1].color).toBe('S');

        const rising = christmasSnowColumn([7, 8, 9, 10, 11, 12, 13, 14], 3);

        expect(rising[0]).toEqual({ from: 0, to: 2, color: 'w' });

        // The steeper the fall, the deeper the shade.
        const shadeOf = (runs: ReturnType<typeof christmasSnowColumn>) => runs.find((run) => run.color === 'S' && run.from === 1);

        expect((shadeOf(christmasSnowColumn([18, 17, 16, 14, 12, 10, 8, 6], 3))?.to ?? 0) > (shadeOf(falling)?.to ?? 0)).toBe(true);
        expect(christmasSnowColumn([0], 0)).toEqual([]);
    });

    it('scatters glints along the crest', () => {
        const glints = christmasSnowGlints(new Array(300).fill(8), seeded(2));

        expect(glints.length).toBeGreaterThan(5);
        expect(glints.every((glint) => glint.column >= 4 && glint.column < 296)).toBe(true);
    });

    it('builds the drift up over its first seconds, at once with reduced motion', () => {
        expect(christmasDriftGrowth(0)).toBe(0.25);
        expect(christmasDriftGrowth(10)).toBeGreaterThan(0.25);
        expect(christmasDriftGrowth(10)).toBeLessThan(1);
        expect(christmasDriftGrowth(25)).toBe(1);
        expect(christmasDriftGrowth(0, 25, true)).toBe(1);
    });

    it('flies the sleigh across now and then, the other way each time, high in the sky', () => {
        expect(christmasSleigh(3, 1000, 600).visible).toBe(false);

        const start = christmasSleigh(6, 1000, 600);
        const later = christmasSleigh(11, 1000, 600);

        expect(start.visible).toBe(true);
        expect(start.leftward).toBe(false);
        expect(later.x).toBeGreaterThan(start.x);
        expect(later.y).toBeLessThan(600 * 0.3);

        expect(christmasSleigh(30, 1000, 600).visible).toBe(false);

        const back = christmasSleigh(6 + 45 + 2, 1000, 600);

        expect(back.visible).toBe(true);
        expect(back.leftward).toBe(true);
        expect(christmasSleigh(6 + 45 + 5, 1000, 600).x).toBeLessThan(back.x);
    });
});

describe('Christmas pixel art', () => {
    it('keeps every pixel map rectangular and in the palette', () => {
        for (const map of [...CHRISTMAS_FLAKE_PIXELS, CHRISTMAS_TREE_PIXELS, christmasPresentPixels('u', 'U')]) {
            expect(new Set(map.map((row) => row.length)).size).toBe(1);

            for (const pixel of map.join('').replace(/\./g, '')) expect(CHRISTMAS_PIXEL_COLORS).toHaveProperty(pixel);
        }
    });

    it('draws flakes bigger the nearer they are', () => {
        expect(CHRISTMAS_FLAKE_PIXELS.map((map) => map.length)).toEqual([1, 3, 5]);
    });

    it('puts a one-pixel outline around a picture, not inside it', () => {
        expect(outlineChristmasPixels(['.w.', 'www'])).toEqual(['..o..', '.owo.', 'owwwo', '.ooo.']);
    });

    it('turns a picture into runs of one colour', () => {
        expect(christmasPixelRuns(['wwr.', '.rr.'])).toEqual([
            { x: 0, y: 0, width: 2, color: 'w' },
            { x: 2, y: 0, width: 1, color: 'r' },
            { x: 1, y: 1, width: 2, color: 'r' }
        ]);
    });

    it('darkens a dim bulb towards a third of its colour', () => {
        expect(christmasDimColor(0xff8040, 1)).toBe(0xff8040);
        expect(christmasDimColor(0xff8040, 0)).toBe(0x4d2613);
        expect(christmasDimColor(0xff8040, 7)).toBe(0xff8040);
    });

    it('hangs icicles on the wire on whole pixels, away from the bulbs and hooks', () => {
        const garland = christmasGarland(900);
        const icicles = christmasIcicles(garland, seeded(5));

        expect(icicles.length).toBeGreaterThan(10);

        for (const icicle of icicles) {
            expect(icicle.x % 2).toBe(0);
            expect(icicle.y % 2).toBe(0);
            expect(icicle.length).toBeGreaterThanOrEqual(2);
            expect(icicle.length).toBeLessThanOrEqual(6);
            expect(garland.bulbs.every((bulb) => Math.abs(bulb.x - icicle.x) > 5)).toBe(true);
        }
    });

    it('draws an icicle wide at the top and pointed at the bottom', () => {
        expect(christmasIciclePixels(4)).toEqual(['wl', 'wl', 'i.', 'l.']);
        expect(christmasIciclePixels(1)).toEqual(['wl']);
    });
});

describe('Christmas wow', () => {
    it('hangs lights on the tree, finds them and keeps the star on top', () => {
        const lights = christmasPixelPositions(CHRISTMAS_TREE_PIXELS, 'x');

        expect(lights.length).toBeGreaterThan(15);
        expect(lights.every((spot) => CHRISTMAS_TREE_PIXELS[spot.y][spot.x] === 'x')).toBe(true);
        expect(christmasPixelPositions(CHRISTMAS_TREE_PIXELS, 'y')[0].y).toBe(0);
        expect(christmasPixelPositions(['.x', 'x.'], 'x')).toEqual([
            { x: 1, y: 0 },
            { x: 0, y: 1 }
        ]);
    });

    it('raises a gust every 32 seconds for 5 seconds, smoothly, and sweeps the snow with it', () => {
        expect(christmasGust(10)).toBe(0);
        expect(christmasGust(14)).toBe(0);
        expect(christmasGust(16.5)).toBeCloseTo(1);
        expect(christmasGust(20)).toBe(0);
        expect(christmasGust(14 + 32 + 2.5)).toBeCloseTo(1);
        expect(christmasWind(16.5)).toBeGreaterThan(christmasWind(11) + 40);
    });

    it('hangs the northern lights high in the sky, fading out at the sides', () => {
        for (let x = 0; x <= 1000; x += 50) {
            for (const band of [0, 1]) {
                const column = christmasAuroraColumn(x, 1000, 600, 37, band);

                expect(column.bottom).toBeGreaterThan(0);
                expect(column.bottom).toBeLessThan(600 * 0.4);
                expect(column.length).toBeGreaterThan(0);
                expect(column.hue).toBeGreaterThanOrEqual(0);
                expect(column.hue).toBeLessThanOrEqual(1);
                expect(column.alpha).toBeGreaterThanOrEqual(0);
                expect(column.alpha).toBeLessThanOrEqual(1);
            }
        }

        expect(christmasAuroraColumn(0, 1000, 600, 5, 0).alpha).toBe(0);
        expect(christmasAuroraColumn(1000, 1000, 600, 5, 0).alpha).toBe(0);
    });

    it('lets glitter drift away from the sleigh, sink and fade out', () => {
        const speck = createChristmasGlitter(100, 50, false, seeded(9));

        expect(speck.vx).toBeLessThan(0);
        expect(createChristmasGlitter(100, 50, true, seeded(9)).vx).toBeGreaterThan(0);

        const startY = speck.y;

        expect(stepChristmasGlitter(speck, 0.5)).toBe(true);
        expect(speck.y).toBeGreaterThan(startY);
        expect(stepChristmasGlitter(speck, 1.2)).toBe(false);
    });
});
