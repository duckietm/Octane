import { ChooserSelectionFilter, GetRoomEngine, type IRoomObjectSpriteVisualization, RoomObjectCategory } from '@octane/renderer';

const activeFilters: Map<string, ChooserSelectionFilter> = new Map();
let animationFrameId: number | null = null;

const startAnimation = (): void => {
    if (animationFrameId !== null) return;

    const animate = (time: number) => {
        const elapsed = time / 1000; // Convert to seconds
        activeFilters.forEach((filter) => {
            filter.time = elapsed; // Update time uniform
        });
        animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);
};

const stopAnimation = (): void => {
    if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
    }
};

export const chooserSelectionVisualizer = {
    show(id: number, category: number = RoomObjectCategory.FLOOR): void {
        const roomObject = GetRoomEngine().getRoomObject(GetRoomEngine().activeRoomId, id, category);
        if (!roomObject) return;

        const visualization = roomObject.visualization as IRoomObjectSpriteVisualization;
        if (!visualization?.sprites?.length) return;

        const filter = new ChooserSelectionFilter([0.7, 0.88, 0.95], [0.29, 0.35, 0.39]);
        const key = `${id}_${category}`;
        activeFilters.set(key, filter);

        for (const sprite of visualization.sprites) {
            if (sprite.blendMode === 'add') continue;
            const existing = (sprite.filters || []).filter((f) => !(f instanceof ChooserSelectionFilter));
            sprite.filters = [...existing, filter];
        }

        startAnimation();
    },

    hide(id: number, category: number = RoomObjectCategory.FLOOR): void {
        const roomObject = GetRoomEngine().getRoomObject(GetRoomEngine().activeRoomId, id, category);
        if (!roomObject) return;

        const visualization = roomObject.visualization as IRoomObjectSpriteVisualization;
        if (!visualization) return;

        const key = `${id}_${category}`;
        activeFilters.delete(key);

        for (const sprite of visualization.sprites) {
            sprite.filters = (sprite.filters || []).filter((f) => !(f instanceof ChooserSelectionFilter));
        }

        if (activeFilters.size === 0) {
            stopAnimation();
        }
    },

    clearAll(): void {
        const roomEngine = GetRoomEngine();

        const roomObjects = [
            ...roomEngine.getRoomObjects(roomEngine.activeRoomId, RoomObjectCategory.FLOOR),
            ...roomEngine.getRoomObjects(roomEngine.activeRoomId, RoomObjectCategory.WALL),
            ...roomEngine.getRoomObjects(roomEngine.activeRoomId, RoomObjectCategory.UNIT)
        ];

        for (const roomObject of roomObjects) {
            const visualization = roomObject.visualization as IRoomObjectSpriteVisualization;
            if (!visualization?.sprites) continue;

            for (const sprite of visualization.sprites) {
                if (!sprite.filters?.some((f) => f instanceof ChooserSelectionFilter)) continue;

                sprite.filters = (sprite.filters || []).filter((f) => !(f instanceof ChooserSelectionFilter));
            }
        }

        activeFilters.clear();
        stopAnimation();
    }
};
