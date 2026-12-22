/** A point of the room's picture, in unscaled room pixels. */
export interface LivecamPoint {
    x: number;
    y: number;
}

export interface LivecamTourStop extends LivecamPoint {
    /** The camera rests here; without it the point is only passed on the way around a gap in the floor. */
    rest: boolean;
}

/** How far apart the places the camera can look at are. */
const STEP = 48;
/** Half a tile around the floor, and room for the avatars and furni that stand on it. */
const EDGE = 32;
const HEADROOM = 96;
/** A view is good with at least this share of the tiles the fullest view has. */
const FULL_ENOUGH = 0.5;

export const LIVECAM_REST_MS = 1500;
const SLOWEST = 40;
const FASTEST = 110;

/** The height at which the renderer's wall map keeps a tile without floor (its -110, stored without the sign). */
const NO_FLOOR = 110;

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

/**
 * The round the livecam makes through a room that does not fit the screen: its top, right, bottom and left, each as far
 * as the view still shows floor and never past the edge of the room. The way between two of them keeps to the floor too.
 * Empty when the whole room fits: the camera then stands still.
 */
export const planLivecamTour = (tiles: LivecamPoint[], viewWidth: number, viewHeight: number): LivecamTourStop[] => {
    if (!tiles.length || !(viewWidth > 0) || !(viewHeight > 0)) return [];

    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    let bottom = -Infinity;

    for (const { x, y } of tiles) {
        left = Math.min(left, x - EDGE);
        right = Math.max(right, x + EDGE);
        top = Math.min(top, y - HEADROOM);
        bottom = Math.max(bottom, y + EDGE);
    }

    const spareX = Math.max(0, right - left - viewWidth);
    const spareY = Math.max(0, bottom - top - viewHeight);

    if (spareX < STEP && spareY < STEP) return [];

    // The places the middle of the view can be, as a grid.
    const columns = Math.floor(spareX / STEP) + 1;
    const rows = Math.floor(spareY / STEP) + 1;
    const middleX = (left + right) / 2;
    const middleY = (top + bottom) / 2;
    const place = (index: number): LivecamPoint => ({
        x: columns > 1 ? middleX - spareX / 2 + ((index % columns) * spareX) / (columns - 1) : middleX,
        y: rows > 1 ? middleY - spareY / 2 + (Math.floor(index / columns) * spareY) / (rows - 1) : middleY
    });

    // How many tiles each of them shows: counted once per block of the picture, then summed up from the corner.
    const across = Math.ceil((right - left) / STEP) + 1;
    const down = Math.ceil((bottom - top) / STEP) + 1;
    const sums = new Float64Array((across + 1) * (down + 1));

    for (const { x, y } of tiles) sums[(Math.floor((y - top) / STEP) + 1) * (across + 1) + Math.floor((x - left) / STEP) + 1]++;

    for (let row = 1; row <= down; row++) {
        for (let column = 1; column <= across; column++) {
            const index = row * (across + 1) + column;

            sums[index] += sums[index - 1] + sums[index - across - 1] - sums[index - across - 2];
        }
    }

    const clamp = (value: number, most: number) => Math.min(most, Math.max(0, value));
    const shown = Array.from({ length: columns * rows }, (_, index) => {
        const { x, y } = place(index);
        const fromX = clamp(Math.round((x - viewWidth / 2 - left) / STEP), across);
        const toX = clamp(Math.round((x + viewWidth / 2 - left) / STEP), across);
        const fromY = clamp(Math.round((y - viewHeight / 2 - top) / STEP), down) * (across + 1);
        const toY = clamp(Math.round((y + viewHeight / 2 - top) / STEP), down) * (across + 1);

        return sums[toY + toX] - sums[toY + fromX] - sums[fromY + toX] + sums[fromY + fromX];
    });
    const most = shown.reduce((highest, count) => Math.max(highest, count), 0);
    const good = shown.map((count) => count > 0 && count >= most * FULL_ENOUGH);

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
    ];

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
    // The way over good places, as few straight lines; null when the floor is not connected.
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

        while (line[line.length - 1] !== to) line.push(before.get(line[line.length - 1]));

        const turns: number[] = [];

        for (let start = 0; start < line.length - 1; ) {
            let end = line.length - 1;

            while (end > start + 1 && !straight(line[start], line[end])) end--;

            turns.push(line[end]);
            start = end;
        }

        return turns;
    };

    // Each stop once; one that cannot be reached over the floor is left out.
    const stops: number[] = [];

    for (const corner of corners) {
        if (!stops.includes(corner) && (!stops.length || way(stops[stops.length - 1], corner))) stops.push(corner);
    }

    if (stops.length < 2) return [];

    return stops.flatMap((stop, index) => {
        const turns = way(stops[(index + stops.length - 1) % stops.length], stop) ?? [stop];

        return turns.map((turn) => ({ ...place(turn), rest: turn === stop }));
    });
};

/** How fast the camera goes (room pixels a second), to see the whole round within one turn where that is not too fast. */
export const livecamTourSpeed = (stops: LivecamTourStop[], turnSeconds: number): number => {
    const length = stops.reduce((sum, stop, index) => {
        const last = stops[(index + stops.length - 1) % stops.length];

        return sum + Math.hypot(stop.x - last.x, stop.y - last.y);
    }, 0);
    const seconds = turnSeconds * 0.9 - (stops.filter((stop) => stop.rest).length * LIVECAM_REST_MS) / 1000;

    return seconds > 0 ? Math.min(FASTEST, Math.max(SLOWEST, length / seconds)) : FASTEST;
};

/** 24-hour clock parts of a moment, on the viewer's own clock. */
export const livecamClock = (now: number): { hours: string; minutes: string } => {
    const date = new Date(now);

    return { hours: String(date.getHours()).padStart(2, '0'), minutes: String(date.getMinutes()).padStart(2, '0') };
};
