import { describe, expect, it } from 'vitest';
import {
    LIVECAM_FILL,
    type LivecamPoint,
    type LivecamTile,
    type LivecamTourStop,
    livecamClock,
    livecamFloor,
    livecamIslands,
    livecamTourSpeed,
    planLivecamTour
} from './LivecamTour';

/** Tiles as the room draws them: 64 by 32 pixels, standing on a corner, so one tile takes 1024 pixels of the picture. */
const TILE_AREA = 1024;
const room = (size: number, has: (x: number, y: number) => boolean = () => true): LivecamTile[] =>
    livecamFloor(size, size, (x, y) => (has(x, y) ? 0 : 110)).map(({ x, y, z }) => ({ x: (x - y) * 32, y: (x + y) * 16 - z * 32, tileX: x, tileY: y }));

const inView = (tiles: LivecamPoint[], at: LivecamPoint, width: number, height: number) =>
    tiles.filter((tile) => Math.abs(tile.x - at.x) <= width / 2 && Math.abs(tile.y - at.y) <= height / 2).length;

/** Every view on the way, a few per leg; a hop to another island only counts where it lands. */
const viewsOnTheWay = (stops: LivecamTourStop[]): LivecamPoint[] =>
    stops.flatMap((stop, index) => {
        const from = stops[(index + stops.length - 1) % stops.length];

        if (stop.hop) return [stop];

        return Array.from({ length: 11 }, (_, step) => ({ x: from.x + ((stop.x - from.x) * step) / 10, y: from.y + ((stop.y - from.y) * step) / 10 }));
    });

/** The emptiest view of the round, as the share of the screen that floor fills. */
const emptiest = (tiles: LivecamPoint[], stops: LivecamTourStop[], width: number, height: number) =>
    Math.min(...viewsOnTheWay(stops).map((at) => inView(tiles, at, width, height))) / ((width * height) / TILE_AREA);

describe('the livecam tour', () => {
    it('looks at the middle of a room that fits the screen, and plans nothing without a screen', () => {
        const tiles = room(10);
        const stops = planLivecamTour(tiles, 1280, 720, TILE_AREA);

        expect(stops).toHaveLength(1);
        expect(stops[0].rest).toBe(true);
        expect(inView(tiles, stops[0], 1280, 720)).toBe(tiles.length);
        expect(planLivecamTour([], 1280, 720)).toEqual([]);
        expect(planLivecamTour(room(40), 0, 0)).toEqual([]);
    });

    it('goes up, right, down and left in a big room, never past its edge and always with the screen well filled', () => {
        const tiles = room(48);
        const stops = planLivecamTour(tiles, 1280, 720, TILE_AREA);
        const rests = stops.filter((stop) => stop.rest);
        const [up, right, down, left] = [...rests.slice(-1), ...rests.slice(0, -1)];

        expect(rests).toHaveLength(4);
        expect(stops.some((stop) => stop.hop)).toBe(false);
        expect(up.y).toBeLessThan(Math.min(right.y, left.y, down.y));
        expect(down.y).toBeGreaterThan(Math.max(right.y, left.y));
        expect(right.x).toBeGreaterThan(Math.max(up.x, down.x));
        expect(left.x).toBeLessThan(Math.min(up.x, down.x));
        expect(up.y - 360).toBeGreaterThanOrEqual(-96);
        expect(down.y + 360).toBeLessThanOrEqual(94 * 16 + 32);
        expect(emptiest(tiles, stops, 1280, 720)).toBeGreaterThanOrEqual(LIVECAM_FILL - 0.03);
    });

    it('only goes up and down when the room is just too high', () => {
        const stops = planLivecamTour(room(20), 1400, 400, TILE_AREA);

        expect(stops.length).toBeGreaterThan(1);
        expect(new Set(stops.map((stop) => Math.round(stop.x))).size).toBe(1);
        expect(new Set(stops.map((stop) => Math.round(stop.y))).size).toBe(2);
    });

    it('keeps to well filled views around a hole and in a bent room', () => {
        const ring = room(64, (x, y) => x < 14 || y < 14 || x > 49 || y > 49);
        const bent = room(64, (x, y) => x < 14 || y < 14);

        for (const tiles of [ring, bent]) {
            const stops = planLivecamTour(tiles, 480, 360, TILE_AREA);

            expect(stops.filter((stop) => stop.rest).length).toBeGreaterThan(2);
            expect(emptiest(tiles, stops, 480, 360)).toBeGreaterThanOrEqual(LIVECAM_FILL - 0.03);
        }
    });

    it('hops from island to island, nearest first, and tours an island that does not fit', () => {
        // A big island at the top, a small one beside it and one far down: a big room with mostly nothing in between.
        const tiles = room(96, (x, y) => (x < 30 && y < 30) || (x >= 40 && x < 46 && y < 6) || (x >= 80 && y >= 80));
        const stops = planLivecamTour(tiles, 1280, 720, TILE_AREA);
        const hops = stops.filter((stop) => stop.hop);
        const islandOf = (at: LivecamPoint) => {
            const first = tiles.reduce((best, tile) => (Math.hypot(tile.x - at.x, tile.y - at.y) < Math.hypot(best.x - at.x, best.y - at.y) ? tile : best));

            if (first.tileX < 30 && first.tileY < 30) return 'big';
            if (first.tileX >= 80) return 'far';
            return 'small';
        };

        expect(hops).toHaveLength(3);
        expect(hops.map(islandOf)).toEqual(['big', 'small', 'far']);
        // The big island is toured, the other two each fit: one stop.
        expect(stops.filter((stop) => stop.rest).length).toBeGreaterThan(3);

        for (const at of viewsOnTheWay(stops)) expect(inView(tiles, at, 1280, 720)).toBeGreaterThan(0);
    });

    it('sees floor with at most three empty tiles between as one island and leaves stray tiles out', () => {
        // Three empty tiles (5, 6, 7) still join, four (14 to 17) part.
        const tiles = room(20, (x, y) => y < 4 && (x < 5 || (x >= 8 && x < 14) || x >= 18));
        const islands = livecamIslands(tiles);

        expect(islands.map((island) => island.length)).toEqual([44, 8]);

        const wide = room(120, (x, y) => (x < 20 && y < 20) || (x >= 100 && y >= 100) || (x === 60 && y === 60) || (x === 61 && y === 60));

        expect(planLivecamTour(wide, 1280, 720, TILE_AREA).filter((stop) => stop.hop)).toHaveLength(2);
    });

    it('leaves out tiles without floor, holes, unknown tiles and the door at the height of the wall', () => {
        const floor = livecamFloor(3, 2, (x, y) => (x === 0 ? (y === 0 ? 110 : 4.6) : 0));

        expect(floor).toEqual([
            { x: 1, y: 0, z: 0 },
            { x: 2, y: 0, z: 0 },
            { x: 1, y: 1, z: 0 },
            { x: 2, y: 1, z: 0 }
        ]);

        const heights: number[][] = [
            [0, 100, 0],
            [0, Number.NaN, 0]
        ];

        expect(livecamFloor(3, 2, (x, y) => heights[y][x])).toEqual([
            { x: 0, y: 0, z: 0 },
            { x: 2, y: 0, z: 0 },
            { x: 0, y: 1, z: 0 },
            { x: 2, y: 1, z: 0 }
        ]);
    });

    it('fits the round in a turn, but never races, and does not count the hops as gliding', () => {
        const stops = planLivecamTour(room(48), 1280, 720, TILE_AREA);

        expect(livecamTourSpeed(stops, 600)).toBe(40);
        expect(livecamTourSpeed(stops, 10)).toBe(110);
        expect(
            livecamTourSpeed(
                [
                    { x: 0, y: 0, rest: true, hop: true },
                    { x: 100000, y: 0, rest: true, hop: true }
                ],
                600
            )
        ).toBe(40);
    });

    it('plans the largest room without a hitch', () => {
        const tiles = room(128);
        const start = performance.now();

        expect(planLivecamTour(tiles, 360, 640, TILE_AREA).length).toBeGreaterThan(3);
        expect(performance.now() - start).toBeLessThan(1000);
    });

    it('shows the time with two digits', () => {
        expect(livecamClock(new Date(2026, 0, 1, 9, 5).getTime())).toEqual({ hours: '09', minutes: '05' });
    });
});
