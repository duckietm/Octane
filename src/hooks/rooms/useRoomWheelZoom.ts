import { registerSharedHook, useSharedHook } from '@/state/useSharedHook';
import { LocalStorageKeys } from '../../api';
import { useLocalStorage } from '../useLocalStorage';

/**
 * "Zoom with the mouse wheel" (Me menu, other settings): the plain wheel over the room zooms through the room's zoom
 * steps, as Ctrl + wheel always does. While furni is being moved or placed the wheel still turns it. Kept in this
 * browser, off by default.
 */
const useRoomWheelZoomState = () => useLocalStorage(LocalStorageKeys.ROOM_WHEEL_ZOOM, false);

export const useRoomWheelZoom = () => useSharedHook(useRoomWheelZoomState);

registerSharedHook(useRoomWheelZoomState);
