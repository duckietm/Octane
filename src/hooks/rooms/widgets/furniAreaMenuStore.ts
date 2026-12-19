import { GetRoomEngine, RoomObjectCategory } from '@octane/renderer';
import type { RoomObjectItem } from '../../../api';
import { createOctaneStore } from '../../../state/createOctaneStore';
import { buildFloorItem, buildWallItem } from './useFurniChooserState';
import { buildUserItem } from './useUserChooserState';

/** The room canvas the room's mouse events go to (DispatchMouseEvent's default). */
const ROOM_CANVAS_ID = 1;

export interface FurniAreaMenu {
    /** The screen point the right click was at. */
    x: number;
    y: number;
    /** The furni, players, pets and bots under it, front-most first. */
    items: RoomObjectItem[];
}

interface FurniAreaMenuState {
    menu: FurniAreaMenu | null;
    open: (menu: FurniAreaMenu) => void;
    close: () => void;
}

/**
 * Client build 116's furni area menu: a right click on the room lists every furni under the cursor; since build 128
 * the players, pets and bots there too.
 */
export const useFurniAreaMenuStore = createOctaneStore<FurniAreaMenuState>()((set) => ({
    menu: null,
    open: (menu) => set({ menu }),
    close: () => set({ menu: null })
}));

/**
 * The furni, players, pets and bots of the active room under a screen point, front-most first, named as the furni
 * and user choosers name them.
 */
export const getFurniAreaItems = (x: number, y: number): RoomObjectItem[] => {
    const objects = GetRoomEngine().getFurnitureAt?.(ROOM_CANVAS_ID, x, y, true) ?? [];
    const items: RoomObjectItem[] = [];

    for (const { object, category } of objects) {
        const item =
            category === RoomObjectCategory.UNIT
                ? buildUserItem(object.id)
                : category === RoomObjectCategory.WALL
                  ? buildWallItem(object)
                  : buildFloorItem(object);

        if (item) items.push(item);
    }

    return items;
};

/** Opens the menu for a right click at x, y; false (and nothing opened) when nothing is there. */
export const openFurniAreaMenuAt = (x: number, y: number): boolean => {
    const items = getFurniAreaItems(x, y);

    if (!items.length) {
        useFurniAreaMenuStore.getState().close();

        return false;
    }

    useFurniAreaMenuStore.getState().open({ x, y, items });

    return true;
};
