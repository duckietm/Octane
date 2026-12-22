/* @vitest-environment jsdom */
import { GetRoomEngine } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLivecamCamera } from './useLivecamCamera';

const setup = (size: number, isRoomTile: (x: number, y: number) => boolean = () => true) => {
    let controlled = false;
    const map = {
        width: size,
        height: size,
        isRoomTile: vi.fn(isRoomTile),
        // The renderer's check: outside the given area, a stackable item only needs room tiles.
        validateLocation(
            x: number,
            y: number,
            sizeX: number,
            sizeY: number,
            areaX: number,
            areaY: number,
            areaWidth: number,
            areaHeight: number,
            stackable: boolean
        ) {
            if (!stackable || sizeX !== 1 || sizeY !== 1 || areaWidth > 0 || areaHeight > 0 || areaX < 0 || areaY < 0) return false;

            return map.isRoomTile(x, y);
        }
    };
    // As the renderer's: a tile without floor is kept at the wall's height, without its sign, so every tile counts as a room tile.
    const walls = { getHeight: (x: number, y: number) => (map.isRoomTile(x, y) ? 0 : 3.6), isRoomTile: () => true };
    const engine = {
        getRoomInstanceRenderingCanvas: vi.fn(() => ({ width: 1280, height: 720, scale: 1 })),
        getRoomInstanceGeometry: () => ({ getScreenPoint: ({ x, y, z }) => ({ x: (x - y) * 32 + 7, y: (x + y) * 16 - z * 32 - 5 }) }),
        getFurnitureStackingHeightMap: () => map,
        getLegacyWallGeometry: () => walls,
        isCinematicCameraControlled: () => controlled,
        setCinematicCameraControl: vi.fn((_: number, value: boolean) => {
            controlled = value;
            return true;
        }),
        moveCinematicCamera: vi.fn(() => true)
    };

    vi.mocked(GetRoomEngine).mockReturnValue(engine as never);

    return { ...engine, map };
};
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('useLivecamCamera', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        vi.useRealTimers();
        vi.mocked(GetRoomEngine).mockReset();
    });

    it('tours a big room for as long as it is on air, inside the room', () => {
        const engine = setup(48);
        const { unmount } = renderHook(() => useLivecamCamera(5, 30));

        expect(engine.moveCinematicCamera).not.toHaveBeenCalled();
        wait(120000);
        expect(engine.moveCinematicCamera.mock.calls.length).toBeGreaterThan(8);

        for (const [roomId, x, y] of engine.moveCinematicCamera.mock.calls as unknown as number[][]) {
            expect(roomId).toBe(5);
            expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
            expect(Math.max(x, y)).toBeLessThan(48);
        }

        unmount();
        expect(engine.setCinematicCameraControl).toHaveBeenLastCalledWith(5, false);

        const moves = engine.moveCinematicCamera.mock.calls.length;

        wait(60000);
        expect(engine.moveCinematicCamera).toHaveBeenCalledTimes(moves);
    });

    it('looks at the middle of a small room and keeps it there, until the screen gets too small for it', () => {
        const engine = setup(10);

        renderHook(() => useLivecamCamera(5, 30));
        wait(60000);

        const spots = new Set((engine.moveCinematicCamera.mock.calls as unknown as number[][]).map(([, x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`));

        expect(engine.moveCinematicCamera).toHaveBeenCalled();
        expect(spots.size).toBe(1);

        engine.getRoomInstanceRenderingCanvas.mockReturnValue({ width: 300, height: 300, scale: 1 });
        act(() => window.dispatchEvent(new Event('resize')));
        wait(20000);

        const toured = new Set((engine.moveCinematicCamera.mock.calls as unknown as number[][]).map(([, x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`));

        expect(toured.size).toBeGreaterThan(2);
    });

    it('stays on the floor of a room that fills only part of its map, though the wall map gives empty tiles a height', () => {
        const engine = setup(64, () => false);

        renderHook(() => useLivecamCamera(5, 30));
        wait(3000);
        expect(engine.moveCinematicCamera).not.toHaveBeenCalled();

        // The room: 12 x 12 tiles in the corner of a 64 x 64 map.
        engine.map.isRoomTile.mockImplementation((x: number, y: number) => x < 12 && y < 12);
        wait(60000);

        expect(engine.moveCinematicCamera).toHaveBeenCalled();

        for (const [, x, y] of engine.moveCinematicCamera.mock.calls as unknown as number[][]) {
            expect(Math.max(x, y)).toBeLessThan(12);
        }
    });

    it('takes the room back after it was loaded anew', () => {
        const engine = setup(10);

        renderHook(() => useLivecamCamera(5, 30));
        wait(2000);
        expect(engine.isCinematicCameraControlled()).toBe(true);
        // A new floor plan loads the room again, without the camera.
        engine.setCinematicCameraControl(5, false);
        engine.setCinematicCameraControl.mockClear();
        wait(6000);
        expect(engine.setCinematicCameraControl).toHaveBeenCalledWith(5, true);
    });

    it('waits for a room that is still loading', () => {
        const engine = setup(48);

        engine.getRoomInstanceRenderingCanvas.mockReturnValue(null);
        renderHook(() => useLivecamCamera(5, 30));
        wait(5000);
        expect(engine.moveCinematicCamera).not.toHaveBeenCalled();
        engine.getRoomInstanceRenderingCanvas.mockReturnValue({ width: 1280, height: 720, scale: 1 });
        wait(600);
        expect(engine.moveCinematicCamera).toHaveBeenCalled();
    });
});
