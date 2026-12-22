import { describe, expect, it } from 'vitest';
import { type LivecamPoint, livecamClock, livecamFloor, livecamTourSpeed, planLivecamTour } from './LivecamTour';

/** Tiles as the room draws them: 64 by 32 pixels, standing on a corner. */
const room = (size: number, has: (x: number, y: number) => boolean = () => true): LivecamPoint[] =>
    livecamFloor(size, size, (x, y) => (has(x, y) ? 0 : 110)).map(({ x, y, z }) => ({ x: (x - y) * 32, y: (x + y) * 16 - z * 32 }));

const inView = (tiles: LivecamPoint[], at: LivecamPoint, width: number, height: number) =>
    tiles.filter((tile) => Math.abs(tile.x - at.x) <= width / 2 && Math.abs(tile.y - at.y) <= height / 2).length;

/** The fewest tiles in view anywhere on the round, against the most any view on it has. */
const emptiest = (tiles: LivecamPoint[], width: number, height: number) => {
    const stops = planLivecamTour(tiles, width, height);
    const counts = stops.flatMap((stop, index) => {
        const from = stops[(index + stops.length - 1) % stops.length];

        return Array.from({ length: 21 }, (_, step) =>
            inView(tiles, { x: from.x + ((stop.x - from.x) * step) / 20, y: from.y + ((stop.y - from.y) * step) / 20 }, width, height)
        );
    });

    return Math.min(...counts) / Math.max(...counts);
};

describe('the livecam tour', () => {
    it('stands still in a room that fits the screen', () => {
        expect(planLivecamTour(room(10), 1280, 720)).toEqual([]);
        expect(planLivecamTour([], 1280, 720)).toEqual([]);
        expect(planLivecamTour(room(40), 0, 0)).toEqual([]);
    });

    it('goes up, right, down and left in a big room, and not past its edge', () => {
        const tiles = room(48);
        const stops = planLivecamTour(tiles, 1280, 720);
        const [up, right, down, left] = stops;

        expect(stops).toHaveLength(4);
        expect(up.y).toBeLessThan(Math.min(right.y, left.y, down.y));
        expect(down.y).toBeGreaterThan(Math.max(right.y, left.y));
        expect(right.x).toBeGreaterThan(Math.max(up.x, down.x));
        expect(left.x).toBeLessThan(Math.min(up.x, down.x));
        expect(up.y - 360).toBeGreaterThanOrEqual(-96);
        expect(down.y + 360).toBeLessThanOrEqual(94 * 16 + 32);
        expect(emptiest(tiles, 1280, 720)).toBeGreaterThan(0.4);
    });

    it('only goes up and down when the room is just too high', () => {
        const stops = planLivecamTour(room(20), 1400, 400);

        expect(stops.length).toBeGreaterThan(1);
        expect(new Set(stops.map((stop) => Math.round(stop.x))).size).toBe(1);
        expect(new Set(stops.map((stop) => Math.round(stop.y))).size).toBe(2);
    });

    it('keeps to the floor around a hole and in a bent room', () => {
        const ring = room(64, (x, y) => x < 14 || y < 14 || x > 49 || y > 49);
        const bent = room(64, (x, y) => x < 14 || y < 14);

        for (const tiles of [ring, bent]) {
            expect(planLivecamTour(tiles, 480, 360).length).toBeGreaterThan(2);
            expect(emptiest(tiles, 480, 360)).toBeGreaterThan(0.3);
        }
    });

    it('leaves out tiles without floor and the door at the height of the wall', () => {
        const floor = livecamFloor(3, 2, (x, y) => (x === 0 ? (y === 0 ? 110 : 4.6) : 0));

        expect(floor).toEqual([
            { x: 1, y: 0, z: 0 },
            { x: 2, y: 0, z: 0 },
            { x: 1, y: 1, z: 0 },
            { x: 2, y: 1, z: 0 }
        ]);
    });

    it('fits the round in a turn, but never races', () => {
        const stops = planLivecamTour(room(48), 1280, 720);

        expect(livecamTourSpeed(stops, 600)).toBe(40);
        expect(livecamTourSpeed(stops, 10)).toBe(110);
    });

    it('plans the largest room without a hitch', () => {
        const tiles = room(128);
        const start = performance.now();

        expect(planLivecamTour(tiles, 360, 640).length).toBeGreaterThan(3);
        expect(performance.now() - start).toBeLessThan(500);
    });

    it('shows the time with two digits', () => {
        expect(livecamClock(new Date(2026, 0, 1, 9, 5).getTime())).toEqual({ hours: '09', minutes: '05' });
    });
});
