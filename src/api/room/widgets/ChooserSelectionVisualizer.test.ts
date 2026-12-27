/* @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';

type Sprite = { filters: unknown[] | null; blendMode: string };

const room = vi.hoisted(() => ({ objects: new Map<string, { id: number; visualization: { sprites: { filters: unknown[] | null; blendMode: string }[] } }>() }));

vi.mock('@octane/renderer', () => ({
    ChooserSelectionFilter: class {
        time = 0;
    },
    RoomObjectCategory: { FLOOR: 10, WALL: 20, UNIT: 100 },
    GetRoomEngine: () => ({
        activeRoomId: 1,
        getRoomObject: (_roomId: number, id: number, category: number) => room.objects.get(`${category}:${id}`) ?? null,
        getRoomObjects: (_roomId: number, category: number) =>
            [...room.objects].filter(([key]) => key.startsWith(`${category}:`)).map(([, roomObject]) => roomObject)
    })
}));

const { chooserSelectionVisualizer } = await import('./ChooserSelectionVisualizer');

const place = (category: number, id: number, filters: unknown[] | null = null): Sprite => {
    const sprite: Sprite = { filters, blendMode: 'normal' };

    room.objects.set(`${category}:${id}`, { id, visualization: { sprites: [sprite] } });

    return sprite;
};

describe('chooserSelectionVisualizer', () => {
    afterEach(() => {
        chooserSelectionVisualizer.clearAll();
        room.objects.clear();
    });

    it('clears the glow of furni, users, pets and bots, and leaves other filters alone', () => {
        const wiredGlow = [{ name: 'wired' }];
        const lamp = place(10, 1);
        const user = place(100, 0);
        const other = place(100, 1, wiredGlow);

        chooserSelectionVisualizer.show(1, 10);
        chooserSelectionVisualizer.show(0, 100);
        expect(lamp.filters).toHaveLength(1);
        expect(user.filters).toHaveLength(1);

        chooserSelectionVisualizer.clearAll();
        expect(lamp.filters).toEqual([]);
        expect(user.filters).toEqual([]);
        expect(other.filters).toBe(wiredGlow);
    });
});
