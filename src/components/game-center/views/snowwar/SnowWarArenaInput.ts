import {
    LONG_LOB_MAX_RANGE_WORLD,
    QUICK_THROW_MAX_RANGE_WORLD,
    SHORT_LOB_MAX_RANGE_WORLD,
    TRAJECTORY_DEFAULT,
    TRAJECTORY_LONG_LOB,
    TRAJECTORY_QUICK,
    TRAJECTORY_SHORT_LOB
} from '../../../../api/snowwar';

/** Player input in the arena as AIR reads it: throw ranges, the modifier keys of a throw and the keyboard walking directions. */

/** AIR projectile caps, expressed in world coordinates like the emulator. */
export const isThrowInRange = (fromX: number, fromY: number, toX: number, toY: number, trajectory: number) => {
    const maxRange =
        trajectory === TRAJECTORY_QUICK
            ? QUICK_THROW_MAX_RANGE_WORLD
            : trajectory === TRAJECTORY_SHORT_LOB
              ? SHORT_LOB_MAX_RANGE_WORLD
              : LONG_LOB_MAX_RANGE_WORLD;
    const dx = toX - fromX;
    const dy = toY - fromY;
    return dx * dx + dy * dy <= maxRange * maxRange;
};

/** Original AIR modifier mapping; opponent clicks default to adaptive aim. */
export const getAirTrajectory = (altKey: boolean, shiftKey: boolean, opponent: boolean): number | null => {
    if (altKey && shiftKey) return TRAJECTORY_SHORT_LOB;
    if (altKey) return TRAJECTORY_LONG_LOB;
    if (shiftKey) return TRAJECTORY_QUICK;
    return opponent ? TRAJECTORY_DEFAULT : null;
};

/**
 * What a tap does on a phone, where there is no Shift or Alt: the player picks it with the chips of the phone HUD.
 * 'walk' is the plain click of the desktop (a tile is walked to, an opponent gets the adaptive throw); the other three
 * throw at whatever is tapped, as Shift, Alt and Alt+Shift do.
 */
export type SnowWarTouchThrowMode = 'walk' | 'quick' | 'lob' | 'short';

export const SNOWWAR_TOUCH_THROW_MODES: { mode: SnowWarTouchThrowMode; nameKey: string; nameFallback: string }[] = [
    { mode: 'walk', nameKey: 'snowwar.touch.walk', nameFallback: 'Walk' },
    { mode: 'quick', nameKey: 'snowwar.touch.quick', nameFallback: 'Quick' },
    { mode: 'short', nameKey: 'snowwar.touch.short', nameFallback: 'Short lob' },
    { mode: 'lob', nameKey: 'snowwar.touch.lob', nameFallback: 'Long lob' }
];

/** The trajectory of a tap in a touch mode; null means the tap walks. */
export const getTouchTrajectory = (mode: SnowWarTouchThrowMode, opponent: boolean): number | null => {
    if (mode === 'quick') return TRAJECTORY_QUICK;
    if (mode === 'lob') return TRAJECTORY_LONG_LOB;
    if (mode === 'short') return TRAJECTORY_SHORT_LOB;
    return opponent ? TRAJECTORY_DEFAULT : null;
};

/** Exact isometric direction mapping from AIR's KeyboardControl. */
export const getKeyboardDirection = (keys: Set<string>): { x: number; y: number } | null => {
    if (keys.has('ArrowUp') && keys.has('ArrowLeft')) return { x: -1, y: 0 };
    if (keys.has('ArrowUp') && keys.has('ArrowRight')) return { x: 0, y: -1 };
    if (keys.has('ArrowDown') && keys.has('ArrowLeft')) return { x: 0, y: 1 };
    if (keys.has('ArrowDown') && keys.has('ArrowRight')) return { x: 1, y: 0 };
    if (keys.has('ArrowUp')) return { x: -1, y: -1 };
    if (keys.has('ArrowDown')) return { x: 1, y: 1 };
    if (keys.has('ArrowLeft')) return { x: -1, y: 1 };
    if (keys.has('ArrowRight')) return { x: 1, y: -1 };

    const letterDirections: [string, number, number][] = [
        ['KeyQ', -1, 0],
        ['KeyW', -1, -1],
        ['KeyE', 0, -1],
        ['KeyA', -1, 1],
        ['KeyD', 1, -1],
        ['KeyZ', 0, 1],
        ['KeyX', 1, 1],
        ['KeyC', 1, 0]
    ];
    for (const [code, x, y] of letterDirections) {
        if (keys.has(code)) return { x, y };
    }
    return null;
};

/** Classic SnowWar props drawn as canvas shapes; everything else is furni. */
export const isClassicItem = (name: string) =>
    name.startsWith('sw_') || name.startsWith('block_') || name.startsWith('obst_') || name.startsWith('snowball_machine');
