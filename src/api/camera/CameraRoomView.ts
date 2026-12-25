import { GetRoomEngine, RoomGeometry } from '@octane/renderer';
import { GetCameraRenderMode } from './CameraServerRender';

const CAMERA_CANVAS_ID = 1;
const NORMAL_ZOOM = 1;
const ZOOM_EPSILON = 0.001;

const getLogicalRoomZoom = (roomId: number): number => {
    const roomEngine = GetRoomEngine();
    const displayScale = roomEngine.getRoomInstanceRenderingCanvasScale(roomId, CAMERA_CANVAS_ID);
    const geometryScale = roomEngine.getRoomInstanceGeometry(roomId, CAMERA_CANVAS_ID)?.scale ?? RoomGeometry.SCALE_ZOOMED_IN;

    return displayScale * (geometryScale / RoomGeometry.SCALE_ZOOMED_IN);
};

/**
 * Behaviour from the AIR client (CameraWidget.startTakingPhoto, RoomThumbnailCameraWidget): no pictures of a room that is
 * zoomed out or turned upside down. A zoomed-in room is fine while the browser draws the picture; a server that draws it
 * gets the scene in unscaled room pixels, which would fill only part of the picture, so there the zoom has to be normal.
 */
export const isRoomViewFitForCamera = (roomId: number): boolean => {
    if (GetRoomEngine().getRoomInstanceRenderingCanvasIsFlipped?.(roomId, CAMERA_CANVAS_ID)) return false;

    const zoom = getLogicalRoomZoom(roomId);

    if (GetCameraRenderMode() === 'server') return Math.abs(zoom - NORMAL_ZOOM) <= ZOOM_EPSILON;

    return zoom >= NORMAL_ZOOM - ZOOM_EPSILON;
};
