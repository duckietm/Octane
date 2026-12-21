import { describe, expect, it } from 'vitest';
import { DAY_NIGHT_GHOST_CELL, DAY_NIGHT_GHOST_COUNT, getDayNightGhostCell, pickDayNightGhost } from './DayNightGhost';

describe('the ghosts of the day and night hotel', () => {
    it('finds each ghost in its cell of the sheet, numbered left to right, top to bottom', () => {
        expect(getDayNightGhostCell(0)).toEqual({ x: 0, y: 0, mirrored: false });
        expect(getDayNightGhostCell(3)).toEqual({ x: 3 * DAY_NIGHT_GHOST_CELL, y: 0, mirrored: false });
        expect(getDayNightGhostCell(5)).toEqual({ x: DAY_NIGHT_GHOST_CELL, y: DAY_NIGHT_GHOST_CELL, mirrored: false });
        expect(getDayNightGhostCell(15)).toEqual({ x: 3 * DAY_NIGHT_GHOST_CELL, y: 3 * DAY_NIGHT_GHOST_CELL, mirrored: false });
        expect(getDayNightGhostCell(16)).toEqual(getDayNightGhostCell(0));
    });

    it('mirrors only ghost number 9, the one that looks right', () => {
        const mirrored = Array.from({ length: DAY_NIGHT_GHOST_COUNT }, (_, index) => index).filter((index) => getDayNightGhostCell(index).mirrored);

        expect(mirrored).toEqual([8]);
        expect(getDayNightGhostCell(8)).toEqual({ x: 0, y: 2 * DAY_NIGHT_GHOST_CELL, mirrored: true });
    });

    it('picks every ghost now and then, and never the same one twice in a row', () => {
        const first = new Set(Array.from({ length: 100 }, (_, step) => pickDayNightGhost(() => step / 100)));

        expect(first.size).toBe(DAY_NIGHT_GHOST_COUNT);
        expect(pickDayNightGhost(() => 0.9999)).toBe(DAY_NIGHT_GHOST_COUNT - 1);

        for (let previous = 0; previous < DAY_NIGHT_GHOST_COUNT; previous++) {
            const next = new Set(Array.from({ length: 100 }, (_, step) => pickDayNightGhost(() => step / 100, previous)));

            expect(next.has(previous)).toBe(false);
            expect(next.size).toBe(DAY_NIGHT_GHOST_COUNT - 1);
        }
    });
});
