/* @vitest-environment jsdom */

import { type IPetBreedingResultData, RoomObjectCategory } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    groupItems: [] as { items: { id: number; isWallItem: boolean }[] }[],
    added: null as ((event: { id: number; category: number }) => void) | null,
    removed: null as ((event: { id: number; category: number }) => void) | null,
    setListNeeded: vi.fn(),
    place: vi.fn(() => true),
    pickup: vi.fn()
}));

vi.mock('../../../api', () => ({ LocalizeText: (key: string) => key, attemptItemPlacement: h.place }));
vi.mock('../../inventory', () => ({ useInventoryFurni: () => ({ groupItems: h.groupItems, setListNeeded: h.setListNeeded }) }));
vi.mock('../../session', () => ({ useUserDataSnapshot: () => ({ userId: 1 }) }));
vi.mock('../engine', () => ({
    useFurniAddedEvent: (_: boolean, handler: typeof h.added) => {
        h.added = handler;
    },
    useFurniRemovedEvent: (_: boolean, handler: typeof h.removed) => {
        h.removed = handler;
    }
}));
vi.mock('./useFurniPickupGuard', () => ({ useFurniPickupGuard: () => ({ pickupRoomObject: h.pickup }) }));

import { usePlantSeedActions } from './usePlantSeedActions';

const seed = (userId: number) => ({ stuffId: 70, userId }) as IPetBreedingResultData;

describe('usePlantSeedActions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.groupItems = [];
    });

    it('gives only the owner a button, usable once the seed is in the furni list', () => {
        const { result, rerender } = renderHook(() => usePlantSeedActions(true, vi.fn()));

        expect(h.setListNeeded).toHaveBeenCalledWith(true);
        expect(result.current(seed(2), 1)).toBeNull();
        expect(result.current(seed(1), 1)?.isDisabled).toBe(true);

        h.groupItems = [{ items: [{ id: -70, isWallItem: false }] }];
        rerender();
        expect(result.current(seed(1), 1)?.isDisabled).toBe(false);
    });

    it('places the seed itself and closes the window only when it is on the mouse', () => {
        const onPlacing = vi.fn();
        const item = { id: 70, isWallItem: false };
        h.groupItems = [{ items: [{ id: 12, isWallItem: false }, item] }];
        const { result } = renderHook(() => usePlantSeedActions(true, onPlacing));

        h.place.mockReturnValueOnce(false);
        result.current(seed(1), 1)?.run();
        expect(onPlacing).not.toHaveBeenCalled();

        result.current(seed(1), 1)?.run();
        expect(h.place).toHaveBeenLastCalledWith(h.groupItems[0], false, item);
        expect(onPlacing).toHaveBeenCalledOnce();
    });

    it('turns into pick up while the seed lies in the room', () => {
        const { result } = renderHook(() => usePlantSeedActions(true, vi.fn()));

        act(() => h.added?.({ id: 70, category: RoomObjectCategory.FLOOR }));
        expect(result.current(seed(1), 2)?.label).toBe('breedpetsresult.widget.seed2.pick');
        result.current(seed(1), 2)?.run();
        expect(h.pickup).toHaveBeenCalledWith(70, RoomObjectCategory.FLOOR);

        act(() => h.removed?.({ id: 70, category: RoomObjectCategory.FLOOR }));
        expect(result.current(seed(1), 2)?.label).toBe('breedpetsresult.widget.seed2.use');
    });
});
