/* @vitest-environment jsdom */
import { GetRoomEngine } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLivecamCamera } from './useLivecamCamera';

const setup = (size: number) => {
    let controlled = false;
    const engine = {
        getRoomInstanceRenderingCanvas: vi.fn(() => ({ width: 1280, height: 720, scale: 1 })),
        getRoomInstanceGeometry: () => ({ getScreenPoint: ({ x, y, z }) => ({ x: (x - y) * 32 + 7, y: (x + y) * 16 - z * 32 - 5 }) }),
        getFurnitureStackingHeightMap: () => ({ width: size, height: size }),
        getLegacyWallGeometry: () => ({ getHeight: () => 0 }),
        isCinematicCameraControlled: () => controlled,
        setCinematicCameraControl: vi.fn((_: number, value: boolean) => {
            controlled = value;
            return true;
        }),
        moveCinematicCamera: vi.fn(() => true)
    };

    vi.mocked(GetRoomEngine).mockReturnValue(engine as never);

    return engine;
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
