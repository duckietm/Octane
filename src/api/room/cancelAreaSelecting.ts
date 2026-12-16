import { GetRoomEngine, RoomAreaSelectionManager } from '@octane/renderer';

export interface AreaSelectionBounds {
    rootX: number;
    rootY: number;
    width: number;
    height: number;
}

/**
 * Stops waiting for the first tile of an area pick (the phone bar's "Done" before the room was touched). The renderer has
 * no cancel: it kept waiting, so walking stayed blocked and the area's highlight stayed cleared. Starting the manager
 * again with the same callback puts it back to idle; the area as it was is shown again. A pick already under way or
 * finished is left alone.
 */
export const cancelAreaSelecting = (
    callback: (rootX: number, rootY: number, width: number, height: number) => void,
    highlightType: string,
    area: AreaSelectionBounds
): boolean => {
    const selection = GetRoomEngine().areaSelectionManager;

    if (selection?.areaSelectionState !== RoomAreaSelectionManager.AWAITING_MOUSE_DOWN) return false;

    selection.deactivate();

    if (!selection.activate(callback, highlightType)) return false;

    if (area.width > 0 && area.height > 0) selection.setHighlight(area.rootX, area.rootY, area.width, area.height);

    return true;
};
