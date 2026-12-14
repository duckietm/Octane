import { GetRoomEngine } from '@octane/renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GetConfigurationValue } from '../../../../api/octane/GetConfigurationValue';
import {
    applyRoomZoom,
    getNearestZoomScale,
    getNextZoomScale,
    getRoomZoomLevel,
    getRoomZoomScale,
    getRoomZoomScales,
    getZoomText,
    parseRoomZoomScales,
    ROOM_ZOOM_FINE_SCALES,
    ROOM_ZOOM_WHOLE_SCALES,
    stepRoomZoom
} from './roomZoom.helpers';

vi.mock('../../../../api/octane/GetConfigurationValue', () => ({
    GetConfigurationValue: vi.fn((_key: string, fallback: unknown) => fallback)
}));

const config = vi.mocked(GetConfigurationValue);

afterEach(() => {
    config.mockImplementation((_key: string, fallback: unknown) => fallback);
    vi.mocked(GetRoomEngine).mockReset();
});

describe('AIR room zoom levels', () => {
    it.each([
        [0, 0.5],
        [1, 1],
        [2, 2],
        [3, 4]
    ])('maps level %i to renderer scale %f', (level, scale) => {
        expect(getRoomZoomScale(level)).toBe(scale);
        expect(getRoomZoomLevel(scale)).toBe(level);
    });

    it('clamps zoom steps between 0.5x and 4x', () => {
        expect(stepRoomZoom(0.5, -1)).toBe(0.5);
        expect(stepRoomZoom(0.5, 1)).toBe(1);
        expect(stepRoomZoom(1, 1)).toBe(2);
        expect(stepRoomZoom(2, 1)).toBe(4);
        expect(stepRoomZoom(4, 1)).toBe(4);
        expect(stepRoomZoom(4, -1)).toBe(2);
    });
});

describe('zoom steps', () => {
    it('keeps the whole steps unless the hotel turns fine steps on', () => {
        expect(getRoomZoomScales()).toBe(ROOM_ZOOM_WHOLE_SCALES);

        config.mockImplementation((key: string, fallback: unknown) => (key === 'room.zoom.fine_steps.enabled' ? true : fallback));
        expect(getRoomZoomScales()).toEqual(ROOM_ZOOM_FINE_SCALES);

        config.mockImplementation((key: string, fallback: unknown) => {
            if (key === 'room.zoom.fine_steps.enabled') return true;
            if (key === 'room.zoom.fine_steps') return '2, 0.5, 1.5';
            return fallback;
        });
        expect(getRoomZoomScales()).toEqual([0.5, 1, 1.5, 2]);
    });

    it('reads a hotel list safely', () => {
        expect(parseRoomZoomScales([3, 0.75, 3, 'x', 0.1, 40])).toEqual([0.75, 1, 3]);
        expect(parseRoomZoomScales('')).toBe(ROOM_ZOOM_FINE_SCALES);
        expect(parseRoomZoomScales(null)).toBe(ROOM_ZOOM_FINE_SCALES);
    });

    it('steps 25% at a time and stops at the ends', () => {
        expect(getNextZoomScale(1, 1, ROOM_ZOOM_FINE_SCALES)).toBe(1.25);
        expect(getNextZoomScale(1, -1, ROOM_ZOOM_FINE_SCALES)).toBe(0.75);
        expect(getNextZoomScale(2, 1, ROOM_ZOOM_FINE_SCALES)).toBe(2.5);
        expect(getNextZoomScale(4, 1, ROOM_ZOOM_FINE_SCALES)).toBe(4);
        expect(getNextZoomScale(0.5, -1, ROOM_ZOOM_FINE_SCALES)).toBe(0.5);
        expect(getNearestZoomScale(1.3, ROOM_ZOOM_FINE_SCALES)).toBe(1.25);
        expect(getNearestZoomScale(Number.NaN, ROOM_ZOOM_FINE_SCALES)).toBe(1);
    });

    it('shows a percentage for fine steps and the AIR level for whole steps', () => {
        expect(getZoomText(1.25, ROOM_ZOOM_FINE_SCALES)).toBe('125%');
        expect(getZoomText(0.5, ROOM_ZOOM_FINE_SCALES)).toBe('50%');
        expect(getZoomText(1, ROOM_ZOOM_WHOLE_SCALES)).toBe('1');
        expect(getZoomText(4, ROOM_ZOOM_WHOLE_SCALES)).toBe('3');
    });
});

describe('applyRoomZoom', () => {
    const mockEngine = () => {
        const engine = {
            getRoomInstanceGeometry: vi.fn(() => ({ performZoomIn: vi.fn(), performZoomOut: vi.fn() })),
            setRoomInstanceRenderingCanvasScale: vi.fn()
        };
        vi.mocked(GetRoomEngine).mockReturnValue(engine as never);
        return engine;
    };

    it('passes a fine step as an exact scale so the engine does not round it down', () => {
        const engine = mockEngine();

        applyRoomZoom(7, 1.25);
        expect(engine.setRoomInstanceRenderingCanvasScale).toHaveBeenLastCalledWith(7, 1, 1.25, null, null, false, true);

        applyRoomZoom(7, 0.75);
        expect(engine.setRoomInstanceRenderingCanvasScale).toHaveBeenLastCalledWith(7, 1, 1.5, null, null, false, true);
    });

    it('passes a whole step as before', () => {
        const engine = mockEngine();

        applyRoomZoom(7, 2);
        expect(engine.setRoomInstanceRenderingCanvasScale).toHaveBeenLastCalledWith(7, 1, 2, null, null, false, false);

        applyRoomZoom(7, 0.5);
        expect(engine.setRoomInstanceRenderingCanvasScale).toHaveBeenLastCalledWith(7, 1, 1, null, null, false, false);
    });
});
