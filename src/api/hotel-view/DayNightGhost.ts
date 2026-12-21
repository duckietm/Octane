import ghostSheetUrl from '../../assets/images/hotelview/daynight_ghosts.png';

/**
 * The ghosts that drift past the day and night hotel in the dead of night. They come from one sprite sheet
 * (`daynight_ghosts.png`): DAY_NIGHT_GHOST_COLUMNS x DAY_NIGHT_GHOST_ROWS cells of DAY_NIGHT_GHOST_CELL pixels, numbered
 * 1 to 16 left to right, top to bottom. Each pass a ghost is picked at random. The ghost flies to the left, so every
 * ghost in the sheet looks left, except those in DAY_NIGHT_GHOSTS_LOOKING_RIGHT, which are drawn mirrored.
 */
export const DAY_NIGHT_GHOST_SHEET = ghostSheetUrl;
export const DAY_NIGHT_GHOST_CELL = 64;
export const DAY_NIGHT_GHOST_COLUMNS = 4;
export const DAY_NIGHT_GHOST_ROWS = 4;
export const DAY_NIGHT_GHOST_COUNT = DAY_NIGHT_GHOST_COLUMNS * DAY_NIGHT_GHOST_ROWS;

/** Ghosts (index in the sheet, 0-based) drawn looking right: number 9, the fast one with the speed lines. */
export const DAY_NIGHT_GHOSTS_LOOKING_RIGHT: ReadonlySet<number> = new Set([8]);

export interface IDayNightGhostCell {
    /** Where the ghost's cell sits in the sheet, in pixels. */
    x: number;
    y: number;
    /** True when the ghost has to be drawn mirrored to look the way it flies. */
    mirrored: boolean;
}

/** The cell of ghost `index` (0-based, wrapped into the sheet). */
export const getDayNightGhostCell = (index: number): IDayNightGhostCell => {
    const ghost = ((Math.floor(index) % DAY_NIGHT_GHOST_COUNT) + DAY_NIGHT_GHOST_COUNT) % DAY_NIGHT_GHOST_COUNT;

    return {
        x: (ghost % DAY_NIGHT_GHOST_COLUMNS) * DAY_NIGHT_GHOST_CELL,
        y: Math.floor(ghost / DAY_NIGHT_GHOST_COLUMNS) * DAY_NIGHT_GHOST_CELL,
        mirrored: DAY_NIGHT_GHOSTS_LOOKING_RIGHT.has(ghost)
    };
};

/** A random ghost for the next pass; never the one of the last pass (`previous`), so two passes always differ. */
export const pickDayNightGhost = (random: () => number, previous: number | null = null): number => {
    if (previous === null) return Math.min(DAY_NIGHT_GHOST_COUNT - 1, Math.floor(random() * DAY_NIGHT_GHOST_COUNT));

    const other = Math.min(DAY_NIGHT_GHOST_COUNT - 2, Math.floor(random() * (DAY_NIGHT_GHOST_COUNT - 1)));

    return other >= previous ? other + 1 : other;
};
