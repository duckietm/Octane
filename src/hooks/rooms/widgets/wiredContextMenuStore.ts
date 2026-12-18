import type { IWiredContextMenuItemLike } from '../../../api/wired/WiredContextMenu';
import { createOctaneStore } from '../../../state/createOctaneStore';

/** The WIRED menu of a selected unit (AIR WiredUserClickHandledEvent with items). */
export interface IWiredUnitContextMenu {
    roomIndex: number;
    /** Whether the normal menu may open: the menu then ends in "Back to the normal menu". */
    openMenu: boolean;
    items: IWiredContextMenuItemLike[];
}

/** The WIRED menu of a selected furni (AIR 3571): id positive for a floor item, negative for a wall item. */
export interface IWiredFurniContextMenu {
    id: number;
    items: IWiredContextMenuItemLike[];
}

export interface WiredContextMenuState {
    /** WiredEnvironment.hasClickUserWired (AIR requiresUserClickResponse): selecting a unit asks the server for its menu. */
    requiresUserClickResponse: boolean;
    /** The unit selected in the room (its room index), -1 for none. */
    selectedUnit: number;
    /** The furni selected in the room (+ floor / - wall), 0 for none. */
    selectedFurni: number;
    unitMenu: IWiredUnitContextMenu | null;
    furniMenu: IWiredFurniContextMenu | null;
    /** AIR isGameMode: no WIRED menus while the room engine is in game mode. */
    gameMode: boolean;
}

const INITIAL: WiredContextMenuState = {
    requiresUserClickResponse: false,
    selectedUnit: -1,
    selectedFurni: 0,
    unitMenu: null,
    furniMenu: null,
    gameMode: false
};

const copyItems = (items: readonly IWiredContextMenuItemLike[] | null | undefined): IWiredContextMenuItemLike[] =>
    (items ?? []).map((item) => ({ id: item.id, text: item.text, enabled: !!item.enabled }));

/** A unit was selected: a menu of another unit or of a furni goes. */
export const selectWiredMenuUnit = (state: WiredContextMenuState, roomIndex: number): Partial<WiredContextMenuState> => ({
    selectedUnit: roomIndex,
    selectedFurni: 0,
    furniMenu: null,
    unitMenu: state.unitMenu && state.unitMenu.roomIndex === roomIndex ? state.unitMenu : null
});

/** A furni was selected: a menu of another furni or of a unit goes. */
export const selectWiredMenuFurni = (state: WiredContextMenuState, id: number): Partial<WiredContextMenuState> => ({
    selectedUnit: -1,
    selectedFurni: id,
    unitMenu: null,
    furniMenu: state.furniMenu && state.furniMenu.id === id ? state.furniMenu : null
});

/** AIR onUserClickHandledEvent: only for the still-selected unit, and only with items (no items keeps the normal menu). */
export const receiveWiredUnitMenu = (
    state: WiredContextMenuState,
    roomIndex: number,
    openMenu: boolean,
    items: readonly IWiredContextMenuItemLike[] | null | undefined
): Partial<WiredContextMenuState> | null => {
    if (roomIndex !== state.selectedUnit || roomIndex < 0) return null;
    if (!items?.length) return state.unitMenu ? { unitMenu: null } : null;

    return { unitMenu: { roomIndex, openMenu: !!openMenu, items: copyItems(items) } };
};

/** AIR onWiredFurniResponse: only for the currently selected furni, and only with items. */
export const receiveWiredFurniMenu = (
    state: WiredContextMenuState,
    id: number,
    items: readonly IWiredContextMenuItemLike[] | null | undefined
): Partial<WiredContextMenuState> | null => {
    if (!id || id !== state.selectedFurni) return null;
    if (!items?.length) return state.furniMenu ? { furniMenu: null } : null;

    return { furniMenu: { id, items: copyItems(items) } };
};

export type WiredContextMenuActions = {
    setRequiresUserClickResponse(value: boolean): void;
    setGameMode(value: boolean): void;
    selectUnit(roomIndex: number): void;
    selectFurni(id: number): void;
    clearSelection(): void;
    receiveUnitMenu(roomIndex: number, openMenu: boolean, items: readonly IWiredContextMenuItemLike[]): void;
    receiveFurniMenu(id: number, items: readonly IWiredContextMenuItemLike[]): void;
    closeUnitMenu(): void;
    closeFurniMenu(): void;
    /** The room went away. */
    reset(): void;
};

export const useWiredContextMenuStore = createOctaneStore<WiredContextMenuState & WiredContextMenuActions>()((set, get) => ({
    ...INITIAL,

    setRequiresUserClickResponse: (value) => set({ requiresUserClickResponse: !!value }),

    setGameMode: (value) => set({ gameMode: !!value }),

    selectUnit: (roomIndex) => set(selectWiredMenuUnit(get(), roomIndex)),

    selectFurni: (id) => set(selectWiredMenuFurni(get(), id)),

    clearSelection: () => set({ selectedUnit: -1, selectedFurni: 0, unitMenu: null, furniMenu: null }),

    receiveUnitMenu: (roomIndex, openMenu, items) => {
        const next = receiveWiredUnitMenu(get(), roomIndex, openMenu, items);

        if (next) set(next);
    },

    receiveFurniMenu: (id, items) => {
        const next = receiveWiredFurniMenu(get(), id, items);

        if (next) set(next);
    },

    closeUnitMenu: () => set({ unitMenu: null }),

    closeFurniMenu: () => set({ furniMenu: null }),

    reset: () => set({ ...INITIAL })
}));
