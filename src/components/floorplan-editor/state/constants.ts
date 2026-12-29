import { HEIGHT_SCHEME } from '@octane/renderer';

export {
    COLORMAP,
    HEIGHT_SCHEME,
    MAX_NUM_TILE_PER_AXIS,
    TILE_SIZE
} from '@octane/renderer';

/** The editor's wall height is the server's value plus one: 0 lets the walls follow the floor, 1 to 16 fixes them. */
export const MIN_WALL_HEIGHT = 0;
export const MIN_FIXED_WALL_HEIGHT = 1;
export const MAX_WALL_HEIGHT = 16;
export const HEIGHT_BRUSH_MIN = 0;
/** The highest tile the height scheme can write: AIR's 29. */
export const HEIGHT_BRUSH_MAX = HEIGHT_SCHEME.length - 2;

export const EMPTY_DOOR = { x: 0, y: 0, dir: 2 as const };
