/** A point of the room's picture, in unscaled room pixels. */
export interface LivecamPoint {
    x: number;
    y: number;
}

/** A floor tile: where its middle is in the picture, and its place on the floor plan. */
export interface LivecamTile extends LivecamPoint {
    tileX: number;
    tileY: number;
}

export interface LivecamTourStop extends LivecamPoint {
    /** The camera rests here; without it the point is only passed on the way around a gap in the floor. */
    rest: boolean;
    /** The way here crosses from another island of floor: the camera hops over quickly instead of gliding. */
    hop: boolean;
}

/** How far apart the places the camera can look at are. */
const STEP = 32;
/** The blocks of the picture the tiles are counted in. */
const CELL = 16;
/** Half a tile around the floor, and room for the avatars and furni that stand on it. */
const EDGE = 32;
const HEADROOM = 96;
/**
 * A view is good when floor fills at least this share of it, or, where the floor is too narrow for that anywhere, at
 * least this share of the most any view of that island shows.
 */
export const LIVECAM_FILL = 0.65;
/** Tiles with at most this many empty tiles between them are one island: the camera glides over a gap that small. */
const ISLAND_GAP = 3;
/** A few stray tiles are not worth a visit when there is more floor. */
const SMALLEST_ISLAND = 4;

export const LIVECAM_REST_MS = 1500;
export const LIVECAM_HOP_MS = 1200;
const SLOWEST = 40;
const FASTEST = 110;

/** From this height on the renderer's wall map keeps a tile without floor: 100 for a hole, 110 for no tile (their -100 and -110, stored without the sign). */
const NO_FLOOR = 100;

/** The tiles with floor. Left out: a tile no neighbour is level with, as the wall map keeps the door at the wall's height. */
export const livecamFloor = (width: number, height: number, heightAt: (x: number, y: number) => number): { x: number; y: number; z: number }[] => {
    const at = (x: number, y: number): number | null => {
        if (x < 0 || y < 0 || x >= width || y >= height) return null;

        const z = heightAt(x, y);

        return Number.isFinite(z) && z >= 0 && z < NO_FLOOR ? z : null;
    };
    const floor: { x: number; y: number; z: number }[] = [];

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const z = at(x, y);

            if (z === null) continue;

            const level = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((other) => other !== null && Math.abs(other - z) <= 1.5);

            if (level) floor.push({ x, y, z });
        }
    }

    return floor;
};

/** The islands of floor, largest first: tiles with at most ISLAND_GAP empty tiles between them belong together. */
export const livecamIslands = <T extends LivecamTile>(tiles: T[]): T[][] => {
    const key = (x: number, y: number) => x * 65536 + y;
    const byPlace = new Map<number, number>();

    tiles.forEach((tile, index) => {
        byPlace.set(key(tile.tileX, tile.tileY), index);
    });

    const seen = new Uint8Array(tiles.length);
    const islands: T[][] = [];
    const reach = ISLAND_GAP + 1;

    for (let first = 0; first < tiles.length; first++) {
        if (seen[first]) continue;

        seen[first] = 1;

        const island = [tiles[first]];

        for (let next = 0; next < island.length; next++) {
            const { tileX, tileY } = island[next];

            for (let dy = -reach; dy <= reach; dy++) {
                for (let dx = -reach; dx <= reach; dx++) {
                    const other = byPlace.get(key(tileX + dx, tileY + dy));

                    if (other === undefined || seen[other]) continue;

                    seen[other] = 1;
                    island.push(tiles[other]);
                }
            }
        }

        islands.push(island);
    }

    return islands.sort((a, b) => b.length - a.length);
};

interface Bounds {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

const boundsOf = (tiles: LivecamPoint[]): Bounds => {
    const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };

    for (const { x, y } of tiles) {
        bounds.left = Math.min(bounds.left, x - EDGE);
        bounds.right = Math.max(bounds.right, x + EDGE);
        bounds.top = Math.min(bounds.top, y - HEADROOM);
        bounds.bottom = Math.max(bounds.bottom, y + EDGE);
    }

    return bounds;
};

const middleOf = (bounds: Bounds): LivecamPoint => ({ x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 });

/** Within a step of the view: the camera then just looks at the middle. */
const fits = (bounds: Bounds, viewWidth: number, viewHeight: number) =>
    bounds.right - bounds.left - viewWidth < STEP && bounds.bottom - bounds.top - viewHeight < STEP;

interface IslandRoute {
    /** From the island's first stop through all its stops. */
    path: LivecamTourStop[];
    /** From its last stop back to the first, when the island is all there is. */
    back: LivecamTourStop[];
}

/**
 * The round through one island: its top, right, bottom and left, each as far as the view is still good (LIVECAM_FILL)
 * and never past the island's edge, and the way between them over good views only. An island that fits is one stop.
 */
const islandRoute = (tiles: LivecamPoint[], viewWidth: number, viewHeight: number, capacity: number): IslandRoute => {
    const bounds = boundsOf(tiles);
    const { left, right, top, bottom } = bounds;
    const single = (at: LivecamPoint): IslandRoute => ({ path: [{ ...at, rest: true, hop: false }], back: [] });

    if (fits(bounds, viewWidth, viewHeight)) return single(middleOf(bounds));

    const spareX = Math.max(0, right - left - viewWidth);
    const spareY = Math.max(0, bottom - top - viewHeight);

    // The places the middle of the view can be, as a grid.
    const columns = spareX > 0 ? Math.max(1, Math.round(spareX / STEP)) + 1 : 1;
    const rows = spareY > 0 ? Math.max(1, Math.round(spareY / STEP)) + 1 : 1;
    const middle = middleOf(bounds);
    const place = (index: number): LivecamPoint => ({
        x: spareX > 0 ? middle.x - spareX / 2 + ((index % columns) * spareX) / (columns - 1) : middle.x,
        y: spareY > 0 ? middle.y - spareY / 2 + (Math.floor(index / columns) * spareY) / (rows - 1) : middle.y
    });

    // How many tiles each of them shows: counted once per block of the picture, then summed up from the corner.
    const across = Math.ceil((right - left) / CELL) + 1;
    const down = Math.ceil((bottom - top) / CELL) + 1;
    const sums = new Float64Array((across + 1) * (down + 1));

    for (const { x, y } of tiles) sums[(Math.floor((y - top) / CELL) + 1) * (across + 1) + Math.floor((x - left) / CELL) + 1]++;

    for (let row = 1; row <= down; row++) {
        for (let column = 1; column <= across; column++) {
            const index = row * (across + 1) + column;

            sums[index] += sums[index - 1] + sums[index - across - 1] - sums[index - across - 2];
        }
    }

    const clamp = (value: number, most: number) => Math.min(most, Math.max(0, value));
    const shown = Array.from({ length: columns * rows }, (_, index) => {
        const { x, y } = place(index);
        const fromX = clamp(Math.round((x - viewWidth / 2 - left) / CELL), across);
        const toX = clamp(Math.round((x + viewWidth / 2 - left) / CELL), across);
        const fromY = clamp(Math.round((y - viewHeight / 2 - top) / CELL), down) * (across + 1);
        const toY = clamp(Math.round((y + viewHeight / 2 - top) / CELL), down) * (across + 1);

        return sums[toY + toX] - sums[toY + fromX] - sums[fromY + toX] + sums[fromY + fromX];
    });
    const most = shown.reduce((highest, count) => Math.max(highest, count), 0);
    const enough = LIVECAM_FILL * Math.min(capacity, most);
    const good = shown.map((count) => count > 0 && count >= enough);

    // The furthest good place each way; of several the one that shows most.
    const furthest = (score: (index: number) => number): number => {
        let best = -1;

        for (let index = 0; index < good.length; index++) {
            if (!good[index]) continue;
            if (best < 0 || score(index) > score(best) || (score(index) === score(best) && shown[index] > shown[best])) best = index;
        }

        return best;
    };
    const row = (index: number) => Math.floor(index / columns);
    const column = (index: number) => index % columns;
    const corners = [
        ...(rows > 1 ? [furthest((index) => -row(index))] : []),
        ...(columns > 1 ? [furthest(column)] : []),
        ...(rows > 1 ? [furthest(row)] : []),
        ...(columns > 1 ? [furthest((index) => -column(index))] : [])
    ].filter((index) => index >= 0);

    // Nothing but good places on the straight line between two.
    const straight = (from: number, to: number): boolean => {
        const steps = Math.max(Math.abs(column(to) - column(from)), Math.abs(row(to) - row(from)));

        for (let step = 1; step < steps; step++) {
            const x = Math.round(column(from) + ((column(to) - column(from)) * step) / steps);
            const y = Math.round(row(from) + ((row(to) - row(from)) * step) / steps);

            if (!good[y * columns + x]) return false;
        }

        return true;
    };
    // The way over good places, as few straight lines; null when they are not connected.
    const way = (from: number, to: number): number[] | null => {
        if (straight(from, to)) return [to];

        const before = new Map<number, number>([[to, to]]);
        const open = [to];

        for (let next = 0; next < open.length && !before.has(from); next++) {
            const here = open[next];

            for (const [dx, dy] of [
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1]
            ]) {
                const x = column(here) + dx;
                const y = row(here) + dy;
                const index = y * columns + x;

                if (x < 0 || y < 0 || x >= columns || y >= rows || !good[index] || before.has(index)) continue;

                before.set(index, here);
                open.push(index);
            }
        }

        if (!before.has(from)) return null;

        const line = [from];

        while (line[line.length - 1] !== to) line.push(before.get(line[line.length - 1]) ?? to);

        const turns: number[] = [];

        for (let start = 0; start < line.length - 1; ) {
            let end = line.length - 1;

            while (end > start + 1 && !straight(line[start], line[end])) end--;

            turns.push(line[end]);
            start = end;
        }

        return turns;
    };

    // Each stop once; one that cannot be reached over good views is left out.
    const stops: number[] = [];

    for (const corner of corners) {
        if (!stops.includes(corner) && (!stops.length || way(stops[stops.length - 1], corner))) stops.push(corner);
    }

    if (stops.length < 2) return single(place(stops.length ? stops[0] : shown.indexOf(most)));

    const legTo = (from: number, to: number): LivecamTourStop[] => (way(from, to) ?? [to]).map((turn) => ({ ...place(turn), rest: turn === to, hop: false }));

    return {
        path: [{ ...place(stops[0]), rest: true, hop: false }, ...stops.slice(1).flatMap((stop, index) => legTo(stops[index], stop))],
        back: legTo(stops[stops.length - 1], stops[0])
    };
};

/**
 * The round the livecam makes through a room. A room that fits the screen is one stop in its middle. In a bigger one the
 * camera tours each island of floor along its top, right, bottom and left, always on views that floor fills well
 * (LIVECAM_FILL), and hops from island to island, nearest first. `tileArea` is how much of the picture one tile takes;
 * without it the views are only measured against each other. Empty when there is nothing to plan.
 */
export const planLivecamTour = (tiles: LivecamTile[], viewWidth: number, viewHeight: number, tileArea = 0): LivecamTourStop[] => {
    if (!tiles.length || !(viewWidth > 0) || !(viewHeight > 0)) return [];

    const whole = boundsOf(tiles);

    if (fits(whole, viewWidth, viewHeight)) return [{ ...middleOf(whole), rest: true, hop: false }];

    const capacity = tileArea > 0 ? (viewWidth * viewHeight) / tileArea : Infinity;
    const all = livecamIslands(tiles);
    const islands = all.filter((island) => island.length >= SMALLEST_ISLAND);

    if (!islands.length) islands.push(all[0]);

    if (islands.length === 1) {
        const { path, back } = islandRoute(islands[0], viewWidth, viewHeight, capacity);

        return back.length ? [...path.slice(1), ...back] : path;
    }

    // The largest island first, then always the nearest one not yet visited.
    const middles = islands.map((island) => middleOf(boundsOf(island)));
    const order = [0];
    const left = new Set(islands.map((_, index) => index).slice(1));

    while (left.size) {
        const here = middles[order[order.length - 1]];
        let nearest = -1;

        for (const index of left) {
            if (
                nearest < 0 ||
                Math.hypot(middles[index].x - here.x, middles[index].y - here.y) < Math.hypot(middles[nearest].x - here.x, middles[nearest].y - here.y)
            ) {
                nearest = index;
            }
        }

        order.push(nearest);
        left.delete(nearest);
    }

    return order.flatMap((index) => {
        const { path } = islandRoute(islands[index], viewWidth, viewHeight, capacity);

        return path.map((stop, step) => (step === 0 ? { ...stop, hop: true } : stop));
    });
};

/** How fast the camera glides (room pixels a second), to see the whole round within one turn where that is not too fast. */
export const livecamTourSpeed = (stops: LivecamTourStop[], turnSeconds: number): number => {
    const length = stops.reduce((sum, stop, index) => {
        if (stop.hop) return sum;

        const last = stops[(index + stops.length - 1) % stops.length];

        return sum + Math.hypot(stop.x - last.x, stop.y - last.y);
    }, 0);
    const pauses = stops.filter((stop) => stop.rest).length * LIVECAM_REST_MS + stops.filter((stop) => stop.hop).length * LIVECAM_HOP_MS;
    const seconds = turnSeconds * 0.9 - pauses / 1000;

    return seconds > 0 ? Math.min(FASTEST, Math.max(SLOWEST, length / seconds)) : FASTEST;
};

/** 24-hour clock parts of a moment, on the viewer's own clock. */
export const livecamClock = (now: number): { hours: string; minutes: string } => {
    const date = new Date(now);

    return { hours: String(date.getHours()).padStart(2, '0'), minutes: String(date.getMinutes()).padStart(2, '0') };
};
