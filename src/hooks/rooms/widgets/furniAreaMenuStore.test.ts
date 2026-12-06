import { GetRoomEngine, RoomObjectCategory } from '@octane/renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openFurniAreaMenuAt, useFurniAreaMenuStore } from './furniAreaMenuStore';

vi.mock('./useFurniChooserState', () => ({
    buildFloorItem: (object: { id: number; type: string }) => (object.id < 0 ? null : { id: object.id, category: 10, name: `floor ${object.type}` }),
    buildWallItem: (object: { id: number; type: string }) => ({ id: object.id, category: 20, name: `wall ${object.type}` })
}));

vi.mock('./useUserChooserState', () => ({
    buildUserItem: (roomIndex: number) => (roomIndex === 99 ? null : { id: roomIndex, category: 100, name: `unit ${roomIndex}` })
}));

afterEach(() => {
    useFurniAreaMenuStore.getState().close();
    vi.mocked(GetRoomEngine).mockReset();
});

const engineWith = (furniture: { object: { id: number; type: string }; category: number }[]) => {
    const getFurnitureAt = vi.fn(() => furniture);

    vi.mocked(GetRoomEngine).mockReturnValue({ getFurnitureAt } as never);

    return getFurnitureAt;
};

describe('the furni area menu', () => {
    it('lists the furni under the cursor front-most first, floor and wall named their own way', () => {
        const getFurnitureAt = engineWith([
            { object: { id: 4, type: 'chair' }, category: RoomObjectCategory.FLOOR },
            { object: { id: -9, type: 'preview' }, category: RoomObjectCategory.FLOOR },
            { object: { id: 2, type: 'poster' }, category: RoomObjectCategory.WALL }
        ]);

        expect(openFurniAreaMenuAt(120, 80)).toBe(true);
        expect(getFurnitureAt).toHaveBeenCalledWith(1, 120, 80, true);
        expect(useFurniAreaMenuStore.getState().menu).toEqual({
            x: 120,
            y: 80,
            items: [
                { id: 4, category: 10, name: 'floor chair' },
                { id: 2, category: 20, name: 'wall poster' }
            ]
        });
    });

    it('lists the players, pets and bots there too, in their place in the stack', () => {
        engineWith([
            { object: { id: 7, type: 'user' }, category: RoomObjectCategory.UNIT },
            { object: { id: 99, type: 'gone' }, category: RoomObjectCategory.UNIT },
            { object: { id: 4, type: 'chair' }, category: RoomObjectCategory.FLOOR }
        ]);

        expect(openFurniAreaMenuAt(10, 10)).toBe(true);
        expect(useFurniAreaMenuStore.getState().menu?.items).toEqual([
            { id: 7, category: 100, name: 'unit 7' },
            { id: 4, category: 10, name: 'floor chair' }
        ]);
    });

    it('opens nothing, and closes an open menu, where no furni is', () => {
        useFurniAreaMenuStore.getState().open({ x: 1, y: 1, items: [] });
        engineWith([]);

        expect(openFurniAreaMenuAt(5, 5)).toBe(false);
        expect(useFurniAreaMenuStore.getState().menu).toBeNull();
    });
});
