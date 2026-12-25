import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ scale: 1, geometry: 64, flipped: false, mode: 'upload' }));

vi.mock('@octane/renderer', () => ({
    RoomGeometry: { SCALE_ZOOMED_IN: 64 },
    GetRoomEngine: () => ({
        getRoomInstanceRenderingCanvasScale: () => mocks.scale,
        getRoomInstanceGeometry: () => ({ scale: mocks.geometry }),
        getRoomInstanceRenderingCanvasIsFlipped: () => mocks.flipped
    })
}));
vi.mock('./CameraServerRender', () => ({ GetCameraRenderMode: () => mocks.mode }));

import { isRoomViewFitForCamera } from './CameraRoomView';

beforeEach(() => Object.assign(mocks, { scale: 1, geometry: 64, flipped: false, mode: 'upload' }));

describe('isRoomViewFitForCamera', () => {
    it('takes the normal and the zoomed-in view', () => {
        expect(isRoomViewFitForCamera(1)).toBe(true);
        mocks.scale = 2;
        expect(isRoomViewFitForCamera(1)).toBe(true);
    });

    it('refuses a zoomed-out view', () => {
        mocks.geometry = 32;
        expect(isRoomViewFitForCamera(1)).toBe(false);
        mocks.geometry = 64;
        mocks.scale = 0.5;
        expect(isRoomViewFitForCamera(1)).toBe(false);
    });

    it('refuses a flipped view', () => {
        mocks.flipped = true;
        expect(isRoomViewFitForCamera(1)).toBe(false);
    });

    it('needs the normal zoom when the server draws the picture', () => {
        mocks.mode = 'server';
        expect(isRoomViewFitForCamera(1)).toBe(true);
        mocks.scale = 2;
        expect(isRoomViewFitForCamera(1)).toBe(false);
    });
});
