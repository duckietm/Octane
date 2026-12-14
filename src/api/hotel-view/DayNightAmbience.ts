/**
 * The living details of the day and night hotel view: what moves in the sky and the gardens at each half hour of the
 * day. Nothing here is a picture; `HotelDayNightSceneView` draws it all with plain elements, in the pixels of the
 * hotel artwork, behind the hotel (sky) or over it (fireflies).
 */

export type DayNightSunTone = 'sunrise' | 'day' | 'sunset';

export interface DayNightPoint {
    x: number;
    y: number;
}

export interface DayNightAmbience {
    /** How bright the stars are: 0 (none) to 1 (deep night). */
    stars: number;
    /** A shooting star crosses the sky now and then. */
    shootingStars: boolean;
    moon: DayNightPoint | null;
    sun: (DayNightPoint & { tone: DayNightSunTone }) | null;
    /** Fireflies drift through the gardens. */
    fireflies: boolean;
    /** A ghost rises out of the peaceful park once in a while: only in the night itself (0:00 - 6:00), not the evening. */
    ghost: boolean;
}

const lerp = (from: number, to: number, step: number, steps: number) => Math.round(from + ((to - from) * step) / steps);

/** The sun climbs out of the sea at the left (6:30 - 9:30), crosses the sky above it and sinks back (16:00 - 18:30). */
const getSun = (slot: number): DayNightAmbience['sun'] => {
    if (slot >= 13 && slot <= 19) return { x: 960, y: lerp(520, 230, slot - 13, 6), tone: 'sunrise' };

    if (slot >= 20 && slot <= 31) {
        const step = slot - 20;

        // A flat arc: highest around midday.
        return { x: lerp(960, 1150, step, 11), y: 230 - Math.round(Math.sin((step / 11) * Math.PI) * 50), tone: 'day' };
    }

    if (slot >= 32 && slot <= 37) return { x: lerp(1150, 1000, slot - 32, 5), y: lerp(230, 540, slot - 32, 5), tone: 'sunset' };

    return null;
};

const getStars = (slot: number): number => {
    if (slot <= 11 || slot >= 40) return 1;

    return { 12: 0.7, 13: 0.35, 14: 0.15, 38: 0.45, 39: 0.75 }[slot] ?? 0;
};

/** What moves in the scene of a half hour of the day (0 - 47). */
export const getDayNightAmbience = (slot: number): DayNightAmbience => {
    const stars = getStars(slot);
    const night = slot <= 11 || slot >= 40;

    return {
        stars,
        shootingStars: stars === 1,
        moon: night ? { x: slot >= 40 ? 960 : 1010, y: slot >= 40 ? 250 : 200 } : null,
        sun: getSun(slot),
        fireflies: night || slot === 38 || slot === 39,
        ghost: slot <= 11
    };
};

/** A small repeatable random source, so the sky looks the same on every visit and in every test. */
const createRandom = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;

    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);

    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};

export interface DayNightStar extends DayNightPoint {
    /** Stars twinkle in three groups, each at its own pace. */
    group: 0 | 1 | 2;
}

/** The stars: spread over the sky behind and above the hotel. */
export const DAY_NIGHT_STARS: ReadonlyArray<DayNightStar> = (() => {
    const random = createRandom(1972);

    return Array.from({ length: 420 }, (_, index) => ({
        x: Math.round(random() * 3000),
        y: Math.round(random() * 1500 - 950),
        group: (index % 3) as 0 | 1 | 2
    }));
})();

export interface DayNightFirefly extends DayNightPoint {
    /** Seconds into its loop a firefly starts at, so they do not move as one. */
    delay: number;
    /** How far it wanders, in pixels. */
    driftX: number;
    driftY: number;
}

/** The gardens fireflies live in: the lawn in front of the hotel and the park behind the pool. */
const FIREFLY_GARDENS = [
    { x: 950, y: 690, width: 420, height: 170, count: 9 },
    { x: 1760, y: 420, width: 300, height: 150, count: 6 },
    { x: 1500, y: 780, width: 260, height: 120, count: 4 }
] as const;

export const DAY_NIGHT_FIREFLIES: ReadonlyArray<DayNightFirefly> = (() => {
    const random = createRandom(7);

    return FIREFLY_GARDENS.flatMap((garden) =>
        Array.from({ length: garden.count }, () => ({
            x: Math.round(garden.x + random() * garden.width),
            y: Math.round(garden.y + random() * garden.height),
            delay: Math.round(random() * 60) / 10,
            driftX: Math.round(random() * 50 - 25),
            driftY: Math.round(random() * 30 - 24)
        }))
    );
})();
