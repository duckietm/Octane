import { GetRoomEngine, RoomGeometry } from '@octane/renderer';
import { GetConfigurationValue } from '../../../../api/octane/GetConfigurationValue';

export const ROOM_ZOOM_SCALES = [0.5, 1, 2, 4] as const;

/** The zoom buttons' steps: whole doublings, as in AIR. */
export const ROOM_ZOOM_WHOLE_SCALES: readonly number[] = [0.5, 1, 2, 4, 8, 16];

/** `room.zoom.fine_steps.enabled`: smaller steps, 25% apart where a player zooms most, wider further in. */
export const ROOM_ZOOM_FINE_SCALES: readonly number[] = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];

const ROOM_ZOOM_MIN = 0.25;
const ROOM_ZOOM_MAX = 16;

/**
 * The steps a hotel set in `room.zoom.fine_steps` (a list or a comma list of scales, 1 = 100%): sorted, without
 * doubles, kept within 25% - 1600% and always holding 100%. Anything unusable gives the default fine steps.
 */
export const parseRoomZoomScales = (value: unknown): readonly number[] => {
    const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
    const scales = raw
        .map((entry) => Number(typeof entry === 'string' ? entry.trim() : entry))
        .filter((scale) => Number.isFinite(scale) && scale >= ROOM_ZOOM_MIN && scale <= ROOM_ZOOM_MAX);

    if (!scales.length) return ROOM_ZOOM_FINE_SCALES;

    return [...new Set([...scales, 1])].sort((a, b) => a - b);
};

/** The steps the zoom buttons and the wheel go through on this hotel. */
export const getRoomZoomScales = (): readonly number[] => {
    if (!GetConfigurationValue<boolean>('room.zoom.fine_steps.enabled', false)) return ROOM_ZOOM_WHOLE_SCALES;

    return parseRoomZoomScales(GetConfigurationValue<unknown>('room.zoom.fine_steps', ROOM_ZOOM_FINE_SCALES));
};

export const getNearestZoomScale = (scale: number, scales: readonly number[]): number => {
    if (Number.isNaN(scale) || scale <= 0) return 1;

    return scales.reduce((nearest, current) => (Math.abs(current - scale) < Math.abs(nearest - scale) ? current : nearest), scales[0]);
};

export const getNextZoomScale = (scale: number, direction: number, scales: readonly number[]): number => {
    const currentScale = getNearestZoomScale(scale, scales);

    if (direction > 0) return scales.find((zoomScale) => zoomScale > currentScale + 0.001) ?? currentScale;

    if (direction < 0) return [...scales].reverse().find((zoomScale) => zoomScale < currentScale - 0.001) ?? currentScale;

    return currentScale;
};

/** The label's value: the level number for whole steps, as before (0 = 50%, 1 = 100%, 2 = 200% …), the percentage for fine steps. */
export const getZoomText = (scale: number, scales: readonly number[]): string => {
    const nearest = getNearestZoomScale(scale, scales);

    if (scales.some((step) => !Number.isInteger(Math.log2(step)))) return `${Math.round(nearest * 100)}%`;

    return (Math.round(Math.log(nearest) / Math.LN2) + 1).toString();
};

export const applyRoomZoom = (roomId: number, logicalScale: number, isFlipForced: boolean = false): void => {
    if (isFlipForced) {
        GetRoomEngine().setRoomInstanceRenderingCanvasScale(roomId, 1, logicalScale, null, null, true);
        return;
    }

    const geometry = GetRoomEngine().getRoomInstanceGeometry(roomId, 1);
    const wantZoomedOutGeometry = logicalScale < 1;

    if (geometry) {
        if (wantZoomedOutGeometry) geometry.performZoomOut();
        else geometry.performZoomIn();
    }

    const displayScale = wantZoomedOutGeometry ? logicalScale * (RoomGeometry.SCALE_ZOOMED_IN / RoomGeometry.SCALE_ZOOMED_OUT) : logicalScale;

    // The engine rounds a zoom level down to a whole step unless it is told the scale is exact (as for the frames
    // of its zoom animation); a fine step such as 125% is passed that way, a whole step as before.
    const isExact = !Number.isInteger(displayScale);

    GetRoomEngine().setRoomInstanceRenderingCanvasScale(roomId, 1, displayScale, null, null, false, isExact);
};

export const getRoomZoomLevel = (scale: number): number => {
    if (!Number.isFinite(scale)) return 1;

    const closestIndex = ROOM_ZOOM_SCALES.reduce((closest, candidate, index) => {
        return Math.abs(candidate - scale) < Math.abs(ROOM_ZOOM_SCALES[closest] - scale) ? index : closest;
    }, 0);

    return closestIndex;
};

export const getRoomZoomScale = (level: number): number => ROOM_ZOOM_SCALES[Math.max(0, Math.min(ROOM_ZOOM_SCALES.length - 1, Math.round(level)))];

export const stepRoomZoom = (currentScale: number, direction: -1 | 1): number => getRoomZoomScale(getRoomZoomLevel(currentScale) + direction);
