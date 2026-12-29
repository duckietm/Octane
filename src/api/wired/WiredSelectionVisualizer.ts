import { GetRoomEngine, type IRoomObject, type IRoomObjectSpriteVisualization, RoomObjectCategory, WiredFilter } from '@octane/renderer';

/*
 * The official picked-furni look (RoomObjectHighLighter): a colour matrix that keeps a quarter of the furni's colour
 * and adds 115.5 / 141 / 141, then the furnitureFilter shader turns what was black (the outline) white. As a mix that
 * is 75 % towards 154 / 188 / 188.
 */
const PICKED_LOOK = { lineColor: [1, 1, 1] as [number, number, number], color: [154 / 255, 188 / 255, 188 / 255] as [number, number, number], mix: 0.75 };

/** Official furni sources of the pick lists (InputSourcesConf): picks 1, picks 2 and the snapshot (read as picks 1). */
const FURNI_SOURCE_PICKS_1 = 100;
const FURNI_SOURCE_PICKS_2 = 101;
const FURNI_SOURCE_SNAPSHOT = 110;

/**
 * Official InputSourcesConf dual furni picking: one furni slot takes the first picks (or the snapshot) and one takes
 * the second picks. The editor then tints the two pick lists apart.
 */
export const isDualFurniPickingMode = (conf: { furniAllowed?: number[][] } | null | undefined): boolean => {
    let first = false;
    let second = false;

    for (const allowed of conf?.furniAllowed ?? []) {
        if (!allowed) continue;
        if (allowed.includes(FURNI_SOURCE_PICKS_1) || allowed.includes(FURNI_SOURCE_SNAPSHOT)) first = true;
        if (allowed.includes(FURNI_SOURCE_PICKS_2)) second = true;
    }

    return first && second;
};

/** An official pick list: 1 is stuffIds (the first picks), 2 is stuffIds2 (the second picks). */
export type WiredPickList = 1 | 2;

const selectionShader: WiredFilter = new WiredFilter(PICKED_LOOK);
// Official dual picking, first set: the picked look, then red and green x 1.13 + 35.
const dualSelectionShader: WiredFilter = new WiredFilter({ ...PICKED_LOOK, scale: [1.13, 1.13, 1], offset: [35 / 255, 35 / 255, 0] });
let dualPickingMode = false;
let editingPickList: WiredPickList = 1;
// Official dual picking, second set: the picked look, then blue x 1.15 + 40.
const secondarySelectionShader: WiredFilter = new WiredFilter({ ...PICKED_LOOK, scale: [1, 1, 1.15], offset: [0, 0, 40 / 255] });
// Official highlightActiveWired(): the open box gets red x 0.9, green + 40, blue + 80 at 80 % alpha.
const activeWiredShader: WiredFilter = new WiredFilter({
    lineColor: [0, 0, 0],
    color: [0, 0, 0],
    mix: 0,
    replaceLine: false,
    scale: [0.9, 1, 1],
    offset: [0, 40 / 255, 80 / 255],
    alpha: 0.8
});
let activeWiredId: number = null;
/** Official VARIABLE_HOLDER_FILTER: red x 0.9, green + 40, blue + 80 at 85 % alpha, with a pale blue glow inside the edges. */
const variableHighlightShader: WiredFilter = new WiredFilter({
    lineColor: [0, 0, 0],
    color: [0, 0, 0],
    mix: 0,
    replaceLine: false,
    scale: [0.9, 1, 1],
    offset: [0, 40 / 255, 80 / 255],
    alpha: 0.85,
    innerGlow: 0xbbf7fa
});
/**
 * What should be highlighted, by "category:objectId". A furni's sprites can be rebuilt (a state
 * change, an animation frame), which drops the filter; {@link WiredSelectionVisualizer.refresh} puts it back.
 */
const intended: Map<string, Set<WiredFilter>> = new Map();

const remember = (category: number, objectId: number, filter: WiredFilter): void => {
    const key = `${category}:${objectId}`;
    let filters = intended.get(key);

    if (!filters) {
        filters = new Set();
        intended.set(key, filters);
    }

    filters.add(filter);
};

const forget = (category: number, objectId: number, filter: WiredFilter): void => {
    const key = `${category}:${objectId}`;
    const filters = intended.get(key);

    if (!filters) return;

    filters.delete(filter);

    if (!filters.size) intended.delete(key);
};

/** The first pick list's look: tinted apart from the second list while dual picking is on. */
const primaryShader = (): WiredFilter => (dualPickingMode ? dualSelectionShader : selectionShader);

const showFurni = (furniId: number, filter: WiredFilter): void => {
    remember(RoomObjectCategory.FLOOR, furniId, filter);
    applySelectionShader(getFurniObject(furniId), filter);
};

const hideFurni = (furniId: number, filter: WiredFilter): void => {
    forget(RoomObjectCategory.FLOOR, furniId, filter);
    clearSelectionShader(getFurniObject(furniId), filter);
};

const hidePrimary = (furniId: number): void => {
    hideFurni(furniId, selectionShader);
    hideFurni(furniId, dualSelectionShader);
};

export const WiredSelectionVisualizer = {
    /** Official highlightActiveWired(): marks the box whose editor is open; one at a time. */
    highlightActiveWired(furniId: number): void {
        if (activeWiredId !== null && activeWiredId !== furniId) {
            WiredSelectionVisualizer.unhighlightActiveWired(activeWiredId);
        }

        activeWiredId = furniId;
        applySelectionShader(getRoomObject(furniId), activeWiredShader);
    },

    unhighlightActiveWired(furniId: number): void {
        if (activeWiredId === furniId) activeWiredId = null;

        clearSelectionShader(getRoomObject(furniId), activeWiredShader);
    },

    /** Puts every intended highlight back on the furni's current sprites. */
    refresh(): void {
        if (activeWiredId !== null) {
            applySelectionShader(getRoomObject(activeWiredId), activeWiredShader);
        }

        for (const [key, filters] of intended) {
            const [category, objectId] = key.split(':').map(Number);
            const roomObject = category === RoomObjectCategory.FLOOR ? getFurniObject(objectId) : getRoomObjectByCategory(objectId, category);

            for (const filter of filters) applySelectionShader(roomObject, filter);
        }
    },

    get isDualPickingMode(): boolean {
        return dualPickingMode;
    },

    /**
     * Official RoomObjectHighLighter: with dual picking on, the first picks get their own tint. Switching the mode
     * repaints the first picks already shown.
     */
    setDualPickingMode(enabled: boolean): void {
        if (dualPickingMode === !!enabled) return;

        const previous = primaryShader();

        dualPickingMode = !!enabled;

        const next = primaryShader();

        for (const [key, filters] of [...intended]) {
            if (!filters.has(previous)) continue;

            const objectId = Number(key.split(':')[1]);

            hideFurni(objectId, previous);
            showFurni(objectId, next);
        }
    },

    get editingPickList(): WiredPickList {
        return editingPickList;
    },

    /**
     * The pick list the room clicks fill. A box with two pick lists switches it when its editor edits the second
     * list (stuffIds2), so a furni picked there gets the second list's tint straight away, as in AIR.
     */
    setEditingPickList(list: WiredPickList): void {
        editingPickList = list === 2 ? 2 : 1;
    },

    /**
     * Official UserDefinedRoomEventsCtrl: the first pick list (stuffIds) always has the first tint and the second
     * (stuffIds2) the blue one, whichever list is being edited. A furni in both lists shows the second tint. Clears
     * both tints from `previousIds` first and returns the ids now tinted, to pass back on the next call.
     */
    showPickLists(previousIds: number[], firstIds: number[], secondIds: number[]): number[] {
        if (previousIds.length) {
            WiredSelectionVisualizer.clearSelectionShaderFromFurni(previousIds);
            WiredSelectionVisualizer.clearSecondarySelectionShaderFromFurni(previousIds);
        }

        const secondSet = new Set(secondIds);
        const firstOnlyIds = firstIds.filter((id) => !secondSet.has(id));

        if (firstOnlyIds.length) WiredSelectionVisualizer.applySelectionShaderToFurni(firstOnlyIds);
        if (secondIds.length) WiredSelectionVisualizer.applySecondarySelectionShaderToFurni(secondIds);

        return Array.from(new Set([...firstIds, ...secondIds]));
    },

    /** A room click picked the furni into the list being edited. */
    show(furniId: number): void {
        if (editingPickList === 2) {
            showFurni(furniId, secondarySelectionShader);
            return;
        }

        showFurni(furniId, primaryShader());
    },

    hide(furniId: number): void {
        hidePrimary(furniId);
        hideFurni(furniId, secondarySelectionShader);
    },

    showSecondary(furniId: number): void {
        showFurni(furniId, secondarySelectionShader);
    },

    hideSecondary(furniId: number): void {
        hideFurni(furniId, secondarySelectionShader);
    },

    clearSelectionShaderFromFurni(furniIds: number[]): void {
        for (const furniId of furniIds) hidePrimary(furniId);
    },

    applySelectionShaderToFurni(furniIds: number[]): void {
        for (const furniId of furniIds) showFurni(furniId, primaryShader());
    },

    clearSecondarySelectionShaderFromFurni(furniIds: number[]): void {
        for (const furniId of furniIds) hideFurni(furniId, secondarySelectionShader);
    },

    applySecondarySelectionShaderToFurni(furniIds: number[]): void {
        for (const furniId of furniIds) showFurni(furniId, secondarySelectionShader);
    },

    clearAllSelectionShaders(): void {
        intended.clear();

        const roomEngine = GetRoomEngine();
        const roomId = roomEngine.activeRoomId;

        if (roomId < 0) return;

        const roomObjects = [
            ...roomEngine.getRoomObjects(roomId, RoomObjectCategory.FLOOR),
            ...roomEngine.getRoomObjects(roomId, RoomObjectCategory.WALL),
            ...roomEngine.getRoomObjects(roomId, RoomObjectCategory.UNIT)
        ];

        for (const roomObject of roomObjects) {
            clearSelectionShader(roomObject, selectionShader);
            clearSelectionShader(roomObject, dualSelectionShader);
            clearSelectionShader(roomObject, secondarySelectionShader);
            clearSelectionShader(roomObject, variableHighlightShader);
        }
    },

    applyVariableHighlightToObjects(objects: Array<{ category: number; objectId: number }>): void {
        for (const object of objects) {
            remember(object.category, object.objectId, variableHighlightShader);
            applySelectionShader(getRoomObjectByCategory(object.objectId, object.category), variableHighlightShader);
        }
    },

    clearVariableHighlightFromObjects(objects: Array<{ category: number; objectId: number }>): void {
        for (const object of objects) {
            forget(object.category, object.objectId, variableHighlightShader);
            clearSelectionShader(getRoomObjectByCategory(object.objectId, object.category), variableHighlightShader);
        }
    }
};

const getRoomObject = (objectId: number): IRoomObject => {
    const roomEngine = GetRoomEngine();

    return roomEngine.getRoomObject(roomEngine.activeRoomId, objectId, RoomObjectCategory.FLOOR);
};

/**
 * A picked furni: official picks give wall items as negative ids; ours keep the item id, so a pick that is no
 * floor item is looked up on the wall.
 */
const getFurniObject = (furniId: number): IRoomObject => {
    const roomEngine = GetRoomEngine();
    const roomId = roomEngine.activeRoomId;

    if (furniId < 0) return roomEngine.getRoomObject(roomId, -furniId, RoomObjectCategory.WALL);

    return roomEngine.getRoomObject(roomId, furniId, RoomObjectCategory.FLOOR) ?? roomEngine.getRoomObject(roomId, furniId, RoomObjectCategory.WALL);
};

const getRoomObjectByCategory = (objectId: number, category: number): IRoomObject => {
    const roomEngine = GetRoomEngine();

    return roomEngine.getRoomObject(roomEngine.activeRoomId, objectId, category);
};

const applySelectionShader = (roomObject: IRoomObject, filter: WiredFilter): void => {
    if (!roomObject) return;

    const visualization = roomObject.visualization as IRoomObjectSpriteVisualization;

    if (!visualization) return;

    let changed = false;

    for (const sprite of visualization.sprites) {
        if (sprite.blendMode === 'add') continue;

        const filters = sprite.filters || [];

        if (filters.includes(filter)) continue;

        // A new list goes through the sprite's setter, which marks the sprite for a redraw.
        sprite.filters = [...filters, filter];
        changed = true;
    }

    // The room canvas only redraws an object whose visualization reports a change.
    if (changed) visualization.updateSpriteCounter++;
};

const clearSelectionShader = (roomObject: IRoomObject, filter: WiredFilter): void => {
    if (!roomObject) return;

    const visualization = roomObject.visualization as IRoomObjectSpriteVisualization;

    if (!visualization) return;

    let changed = false;

    for (const sprite of visualization.sprites) {
        if (!sprite.filters?.includes(filter)) continue;

        sprite.filters = sprite.filters.filter((current) => current !== filter);
        changed = true;
    }

    if (changed) visualization.updateSpriteCounter++;
};
