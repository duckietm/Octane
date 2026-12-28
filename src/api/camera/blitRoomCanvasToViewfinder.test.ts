/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';

const canvas = { width: 800, height: 600, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) };
let master: Record<string, unknown> | null = null;

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GetRenderer: () => ({ canvas, resolution: 1 }),
    GetRoomEngine: () => ({ getActiveRoomInstanceRenderingCanvas: () => ({ master }) }),
    OctaneRectangle: class {
        constructor(
            public x: number,
            public y: number,
            public width: number,
            public height: number
        ) {}
    }
}));

const { getViewfinderRoomFrame } = await import('./blitRoomCanvasToViewfinder');

const viewfinder = () => {
    const target = document.createElement('canvas');

    target.getBoundingClientRect = () => ({ left: 200, top: 100, width: 320, height: 320 }) as DOMRect;

    return target;
};

describe('the photo area', () => {
    afterEach(() => {
        master = null;
    });

    it('is read through toLocal, not through the transform an earlier photo left behind', () => {
        master = {
            worldTransform: { applyInverse: () => ({ x: 9999, y: 9999 }) },
            toLocal: ({ x, y }: { x: number; y: number }) => ({ x: x - 50, y: y - 20 })
        };

        expect(getViewfinderRoomFrame(viewfinder(), 320, 320)).toMatchObject({ x: 150, y: 80, width: 320, height: 320 });
    });

    it('is the screen area for a canvas without a transform', () => {
        master = {};

        expect(getViewfinderRoomFrame(viewfinder(), 320, 320)).toMatchObject({ x: 200, y: 100, width: 320, height: 320 });
    });
});
