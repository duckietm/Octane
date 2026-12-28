/** The winter header of the "holidays" theme: what is drawn at a moment, apart from the drawing itself. */
export const WIRED_HOLIDAY_FPS = 16;

const SNOW_LAYER_HEIGHT = 224;
const SNOW_LOOP = 64;
const SNOW_SWAY = 7;

export interface WiredHolidayShow {
    frameWidth: number;
    frameHeight: number;
    columns: number;
    /** Rows of the sheet one firework uses. */
    rowsPerShow: number;
    shows: number;
    secondsPerShow: number;
    /** From the right edge, one place per show in turn. */
    offsets: readonly number[];
    /** From the top edge. */
    top: number;
    snowLayers: number;
}

export const WIRED_WINTER_SHOW: WiredHolidayShow = {
    frameWidth: 48,
    frameHeight: 48,
    columns: 24,
    rowsPerShow: 1,
    shows: 3,
    secondsPerShow: 6,
    offsets: [77, 67],
    top: 2,
    snowLayers: 2
};

export const WIRED_NEW_YEAR_SHOW: WiredHolidayShow = {
    frameWidth: 96,
    frameHeight: 64,
    columns: 16,
    rowsPerShow: 4,
    shows: 4,
    secondsPerShow: 15,
    offsets: [96],
    top: 0,
    snowLayers: 1
};

/** The city and its big fireworks: 26 December to the end of January (UTC); the gingerbread house otherwise. */
export const isWiredNewYear = (date: Date): boolean => date.getUTCMonth() === 0 || (date.getUTCMonth() === 11 && date.getUTCDate() >= 26);

/** The sheet's cell of this frame and its place from the right edge; null in the pause between two shows. */
export const wiredHolidaySpark = (show: WiredHolidayShow, frame: number): { sourceX: number; sourceY: number; fromRight: number } | null => {
    const perShow = show.secondsPerShow * WIRED_HOLIDAY_FPS;
    const cell = frame % perShow;

    if (cell >= show.columns * show.rowsPerShow) return null;

    const turn = Math.floor(frame / perShow);
    const row = (turn % show.shows) * show.rowsPerShow + Math.floor(cell / show.columns);

    return {
        sourceX: (cell % show.columns) * show.frameWidth,
        sourceY: row * show.frameHeight,
        fromRight: show.offsets[turn % show.offsets.length]
    };
};

/** Where in the snow sheet a layer is read: moving up through the sheet makes the flakes fall. */
export const wiredHolidaySnow = (layer: number, frame: number, height: number): { sourceX: number; sourceY: number } => ({
    sourceX: SNOW_SWAY + 1 + Math.round(SNOW_SWAY * Math.sin(frame / 27 + layer)),
    sourceY: SNOW_LAYER_HEIGHT * (layer + 1) - height - ((frame * (layer + 1)) % SNOW_LOOP)
});

const HOUSE_WIDTH = 94;
const TALL_HEADER = 72;
const WIDE_HEADER = 360;

/** Whether the gingerbread house is dimmed: a long name, a tall header or the source buttons would lie on it. */
export const isWiredHolidayShaded = (titleWidth: number, width: number, height: number, hasSelector: boolean): boolean =>
    titleWidth + HOUSE_WIDTH > width || (height > TALL_HEADER && width < WIDE_HEADER) || hasSelector;
