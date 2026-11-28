import { GetDesiredResolution } from '@octane/renderer';
import { isHandheldActive } from '../../state/handheldStore';
import { GetConfigurationValue } from '../octane/GetConfigurationValue';

/**
 * How the room canvas spends the phone's GPU. Three things, all phone-only except the empty-stage skip:
 *
 * - Resolution: a dense phone screen (pixel ratio 3) would draw 9x the pixels of a ratio of 1. The room art is drawn at
 *   whole CSS-pixel scales, so a canvas capped at 2 and enlarged by the browser keeps every art pixel the same block of
 *   device pixels (1.5 canvas pixels each, both the same colour); only filtered edges get coarser.
 * - Frame rate: on a 90/120 Hz phone the room is drawn at most `room.render.handheld.max_fps` times a second. Only the
 *   drawing is skipped: the room engine still updates every frame, so packets, movement and animation clocks run on.
 * - Covered: while a full-screen opaque phone sheet hides the whole room (useHandheldRoomCover), nothing is drawn; the
 *   first frame after it closes draws again.
 *
 * An empty stage (no room open) is cleared once and then left alone, on every layout: the canvas shows the same nothing.
 */

export const HANDHELD_ROOM_RESOLUTION_KEY = 'room.render.handheld.max_resolution';
export const HANDHELD_ROOM_FPS_KEY = 'room.render.handheld.max_fps';

export const DEFAULT_HANDHELD_ROOM_RESOLUTION = 2;
export const DEFAULT_HANDHELD_ROOM_FPS = 60;

const readNumber = (key: string, fallback: number): number => {
    try {
        const value = Number(GetConfigurationValue<unknown>(key, fallback));

        return Number.isFinite(value) ? value : fallback;
    } catch {
        return fallback;
    }
};

/** The room canvas resolution: the renderer's answer for this screen, capped on a phone (0 in the key: no cap). */
export const getRoomRenderResolution = (): number =>
    GetDesiredResolution(isHandheldActive() ? readNumber(HANDHELD_ROOM_RESOLUTION_KEY, DEFAULT_HANDHELD_ROOM_RESOLUTION) : undefined);

/** The phone's room frame rate cap (0: the display's rate). */
export const readHandheldRoomMaxFps = (): number => Math.max(0, readNumber(HANDHELD_ROOM_FPS_KEY, DEFAULT_HANDHELD_ROOM_FPS));

const covers = new Set<symbol>();

/** Marks the room as hidden behind something opaque until the returned function is called. */
export const addRoomCover = (): (() => void) => {
    const token = Symbol('room-cover');

    covers.add(token);

    return () => {
        covers.delete(token);
    };
};

export const isRoomCovered = (): boolean => covers.size > 0;

const COLOUR = /rgba?\(([^)]*)\)/g;

/** The alpha of a computed colour (`rgb(...)`, `rgba(...)`, `rgb(r g b / a)`), 0 for `transparent`. */
const colourAlpha = (colour: string): number => {
    const value = colour.trim();

    if (!value || value === 'transparent') return 0;

    const match = /^rgba?\(([^)]*)\)$/.exec(value);

    if (!match) return 0;

    const parts = match[1].split(/[\s,/]+/).filter(Boolean);

    if (parts.length < 4) return 1;

    const alpha = parts[3].endsWith('%') ? Number.parseFloat(parts[3]) / 100 : Number.parseFloat(parts[3]);

    return Number.isFinite(alpha) ? alpha : 0;
};

/**
 * Whether a computed background paints its box fully opaque: an opaque colour, or a gradient made only of opaque colours.
 * Anything else (an image, a see-through colour, `none`) may show what lies under it.
 */
export const isOpaqueBackground = (style: Pick<CSSStyleDeclaration, 'backgroundColor' | 'backgroundImage'>): boolean => {
    if (colourAlpha(style.backgroundColor ?? '') >= 1) return true;

    const image = (style.backgroundImage ?? '').trim();

    if (!/^(linear|radial|conic)-gradient\(/.test(image) || image.includes('url(') || image.includes('transparent')) return false;

    const colours = [...image.matchAll(COLOUR)].map((match) => match[0]);

    return colours.length > 0 && colours.every((colour) => colourAlpha(colour) >= 1);
};

export interface RoomDrawFrame {
    /** Milliseconds of the frame (the ticker's time). */
    now: number;
    handheld: boolean;
    covered: boolean;
    /** Nothing on the stage (no room open). */
    stageEmpty: boolean;
}

/**
 * Decides, frame by frame, whether the room canvas is drawn. A frame-rate cap lets a frame through once at least three
 * quarters of the cap's period has passed since the last drawn one: halfway between one and two refreshes of the target,
 * so a 120 Hz display draws every second refresh (60 fps) evenly and a 60 Hz one every refresh, whatever the jitter.
 */
export class RoomDrawGate {
    private lastDrawAt = Number.NEGATIVE_INFINITY;
    private drewEmpty = false;

    constructor(private readonly handheldMaxFps: number) {}

    public shouldDraw(frame: RoomDrawFrame): boolean {
        if (frame.stageEmpty) {
            if (this.drewEmpty) return false;

            this.drewEmpty = true;
            this.lastDrawAt = frame.now;

            return true;
        }

        this.drewEmpty = false;

        if (frame.handheld) {
            if (frame.covered) return false;

            if (this.handheldMaxFps > 0 && frame.now - this.lastDrawAt < (1000 / this.handheldMaxFps) * 0.75) return false;
        }

        this.lastDrawAt = frame.now;

        return true;
    }
}
