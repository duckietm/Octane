import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NeighborhoodFloor, neighborhoodLineBetween, neighborhoodTileAt } from './WiredNeighborhoodSelectorView';

// The centre of grid tile (gx, gy) in a drawing of `dimension` tiles, as the floor lays it out.
const centre = (gx: number, gy: number, dimension: number) => ({ x: 8 * (gx - gy + dimension), y: 4 * (gx + gy) + 4 });

describe('neighborhoodTileAt', () => {
    it('maps every tile centre back to its tile', () => {
        const dimension = 5;

        for (let gx = 0; gx < dimension; gx++) {
            for (let gy = 0; gy < dimension; gy++) {
                const { x, y } = centre(gx, gy, dimension);

                expect(neighborhoodTileAt(x, y, dimension)).toEqual({ gx, gy });
            }
        }
    });

    it('gives null outside the diamond', () => {
        expect(neighborhoodTileAt(0, 0, 5)).toBeNull();
        expect(neighborhoodTileAt(80, 100, 5)).toBeNull();
    });
});

describe('neighborhoodLineBetween', () => {
    it('leaves out both ends', () => {
        expect(neighborhoodLineBetween(0, 0, 1, 1)).toEqual([]);
        expect(neighborhoodLineBetween(0, 0, 3, 0)).toEqual([
            { x: 1, y: 0 },
            { x: 2, y: 0 }
        ]);
    });

    it('fills a diagonal without gaps', () => {
        expect(neighborhoodLineBetween(4, 4, 0, 0)).toEqual([
            { x: 3, y: 3 },
            { x: 2, y: 2 },
            { x: 1, y: 1 }
        ]);
    });
});

describe('NeighborhoodFloor', () => {
    afterEach(cleanup);

    it('draws the tiles a fast drag skips over', () => {
        const onDraw = vi.fn();

        render(<NeighborhoodFloor radius={2} tiles={new Set()} root={{ x: 0, y: 0 }} onDraw={onDraw} />);

        const floor = screen.getByTestId('neighborhood-floor');
        // Drawn at twice its natural size (5 tiles: 96 x 48).
        floor.getBoundingClientRect = () => ({ left: 10, top: 20, width: 192, height: 96, right: 202, bottom: 116, x: 10, y: 20, toJSON: () => ({}) });

        const at = (gx: number, gy: number) => {
            const { x, y } = centre(gx, gy, 5);

            return { clientX: 10 + x * 2, clientY: 20 + y * 2, buttons: 1, button: 0, pointerId: 1 };
        };

        fireEvent.pointerDown(floor, at(0, 2));
        fireEvent.pointerMove(floor, at(0, 2));
        fireEvent.pointerMove(floor, at(4, 2));

        expect(onDraw.mock.calls).toEqual([
            [-2, 0],
            [2, 0],
            [-1, 0],
            [0, 0],
            [1, 0]
        ]);

        fireEvent.pointerUp(window, { pointerId: 1 });
        fireEvent.pointerMove(floor, at(4, 4));

        expect(onDraw).toHaveBeenCalledTimes(5);
    });

    it('lets a finger drag a line of tiles and ignores a second finger', () => {
        const onDraw = vi.fn();

        render(<NeighborhoodFloor radius={2} tiles={new Set()} root={{ x: 0, y: 0 }} onDraw={onDraw} />);

        const floor = screen.getByTestId('neighborhood-floor');
        floor.getBoundingClientRect = () => ({ left: 0, top: 0, width: 96, height: 48, right: 96, bottom: 48, x: 0, y: 0, toJSON: () => ({}) });

        const touch = (gx: number, gy: number, pointerId: number) => {
            const { x, y } = centre(gx, gy, 5);

            // A touch reports no mouse buttons while it moves.
            return { clientX: x, clientY: y, button: 0, buttons: 0, pointerId, pointerType: 'touch' };
        };

        expect(floor.style.touchAction).toBe('none');

        fireEvent.pointerDown(floor, touch(0, 0, 7));
        fireEvent.pointerMove(floor, touch(2, 0, 7));
        fireEvent.pointerMove(floor, touch(4, 4, 8));

        expect(onDraw.mock.calls).toEqual([
            [-2, -2],
            [0, -2],
            [-1, -2]
        ]);

        fireEvent.pointerCancel(floor, { pointerId: 7 });
        fireEvent.pointerMove(floor, touch(4, 0, 7));

        expect(onDraw).toHaveBeenCalledTimes(3);
    });

    it('has no browser tooltips on the tiles', () => {
        const { container } = render(<NeighborhoodFloor radius={1} tiles={new Set()} root={{ x: 0, y: 0 }} onDraw={vi.fn()} />);

        expect(container.querySelector('[title]')).toBeNull();
    });
});
