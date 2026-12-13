import { describe, expect, it } from 'vitest';
import { QUICK_THROW_MAX_RANGE_WORLD, TRAJECTORY_DEFAULT, TRAJECTORY_LONG_LOB, TRAJECTORY_QUICK, TRAJECTORY_SHORT_LOB } from '../../../../api/snowwar';
import { findEditorPath, tileDirection } from './SnowWarArenaEditor';
import { getAirTrajectory, getKeyboardDirection, isClassicItem, isThrowInRange } from './SnowWarArenaInput';

describe('arena input', () => {
    it('maps the modifier keys of a throw as AIR does', () => {
        expect(getAirTrajectory(true, true, false)).toBe(TRAJECTORY_SHORT_LOB);
        expect(getAirTrajectory(true, false, false)).toBe(TRAJECTORY_LONG_LOB);
        expect(getAirTrajectory(false, true, false)).toBe(TRAJECTORY_QUICK);
        expect(getAirTrajectory(false, false, true)).toBe(TRAJECTORY_DEFAULT);
        expect(getAirTrajectory(false, false, false)).toBeNull();
    });

    it('caps a quick throw at its range', () => {
        expect(isThrowInRange(0, 0, QUICK_THROW_MAX_RANGE_WORLD, 0, TRAJECTORY_QUICK)).toBe(true);
        expect(isThrowInRange(0, 0, QUICK_THROW_MAX_RANGE_WORLD, 1, TRAJECTORY_QUICK)).toBe(false);
    });

    it('walks the isometric directions of the arrow keys and the letter keys', () => {
        expect(getKeyboardDirection(new Set(['ArrowUp']))).toEqual({ x: -1, y: -1 });
        expect(getKeyboardDirection(new Set(['ArrowUp', 'ArrowRight']))).toEqual({ x: 0, y: -1 });
        expect(getKeyboardDirection(new Set(['KeyC']))).toEqual({ x: 1, y: 0 });
        expect(getKeyboardDirection(new Set())).toBeNull();
    });

    it('knows the classic props from furni', () => {
        expect(isClassicItem('sw_tree1')).toBe(true);
        expect(isClassicItem('snowball_machine_x')).toBe(true);
        expect(isClassicItem('chair_norja')).toBe(false);
    });
});

describe('the editor walker', () => {
    it('turns a step into one of the eight Habbo directions', () => {
        expect(tileDirection(0, 1)).toBe(4);
        expect(tileDirection(1, 0)).toBe(2);
        expect(tileDirection(-1, -1)).toBe(7);
        expect(tileDirection(0, -3)).toBe(0);
    });

    it('finds the shortest walk without cutting a corner past a void tile', () => {
        //   x 0 1 2
        // y0  0 0 0
        // y1  0 x 0
        // y2  0 0 0
        const rows = ['000', '0x0', '000'];

        const path = findEditorPath(rows, { x: 0, y: 0 }, { x: 2, y: 2 }, 3, 3);
        expect(path).toHaveLength(5);
        expect(path[0]).toEqual({ x: 0, y: 0 });
        expect(path.at(-1)).toEqual({ x: 2, y: 2 });
        expect(path.some((tile) => tile.x === 1 && tile.y === 1)).toBe(false);

        expect(findEditorPath(['00', '00'], { x: 0, y: 0 }, { x: 1, y: 1 }, 2, 2)).toEqual([
            { x: 0, y: 0 },
            { x: 1, y: 1 }
        ]);
        expect(findEditorPath(rows, { x: 0, y: 0 }, { x: 1, y: 1 }, 3, 3)).toBeNull();
        expect(findEditorPath(['00', '00'], { x: 0, y: 0 }, { x: 1, y: 1 }, 2, 2, new Set([1, 2, 3]))).toBeNull();
    });
});
