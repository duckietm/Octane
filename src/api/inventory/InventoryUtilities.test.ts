/* @vitest-environment jsdom */
import { GetRoomEngine, GetRoomSessionManager } from '@octane/renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GroupItem } from './GroupItem';
import type { IBotItem } from './IBotItem';
import {
    attemptBotPlacement,
    attemptItemPlacement,
    attemptPetPlacement,
    cancelRoomObjectPlacement,
    getPlacingItemId,
    isObjectMoverRequested,
    PLACEMENT_ANSWER_MS,
    setPlacingItemId,
    settlePlacement
} from './InventoryUtilities';
import type { IPetItem } from './IPetItem';

const processRoomObjectPlacement = vi.fn(() => true);

const setUp = (playTestMode: boolean, freeFurniMovements = false) => {
    const session = { roomId: 1, isRoomOwner: true, allowPets: true, controllerLevel: 0, playTestMode };

    vi.mocked(GetRoomSessionManager).mockReturnValue({ getSession: () => session } as never);
    vi.mocked(GetRoomEngine).mockReturnValue({
        activeRoomHasFreeFurniMovementsMode: freeFurniMovements,
        processRoomObjectPlacement,
        cancelRoomObjectPlacement: vi.fn()
    } as never);
};

const furniItem = () => ({ id: 3, ref: 3, category: 1, isWallItem: false, type: 10, extra: 0, stuffData: {} });

const furni = () =>
    ({
        getUnlockedCount: () => 1,
        getLastItem: furniItem,
        getLastUnlockedItem: furniItem
    }) as unknown as GroupItem;

const pet = { petData: { id: 4, typeId: 0, level: 1, figureData: { figuredata: '0 0 ffffff' } } } as unknown as IPetItem;

const bot = { botData: { id: 5, figure: 'hd-180-1' } } as unknown as IBotItem;

describe('inventory placement in playtest (the hotel rule beyond AIR)', () => {
    afterEach(() => {
        cancelRoomObjectPlacement();
        processRoomObjectPlacement.mockClear();
        vi.mocked(GetRoomSessionManager).mockReset();
        vi.mocked(GetRoomEngine).mockReset();
    });

    it('places furni, pets and bots in normal play', () => {
        setUp(false);

        expect(attemptItemPlacement(furni())).toBe(true);
        expect(attemptPetPlacement(pet)).toBe(true);
        expect(attemptBotPlacement(bot)).toBe(true);
        expect(processRoomObjectPlacement).toHaveBeenCalledTimes(3);
    });

    it('places nothing from the inventory in playtest, the room owner included', () => {
        setUp(true);

        expect(attemptItemPlacement(furni())).toBe(false);
        expect(attemptPetPlacement(pet)).toBe(false);
        expect(attemptBotPlacement(bot)).toBe(false);
        expect(processRoomObjectPlacement).not.toHaveBeenCalled();
    });

    it('places again in playtest when the room has free furni movements', () => {
        setUp(true, true);

        expect(attemptItemPlacement(furni())).toBe(true);
        expect(processRoomObjectPlacement).toHaveBeenCalledTimes(1);
    });
});

describe('inventory placement of a stack with a locked item', () => {
    afterEach(() => {
        cancelRoomObjectPlacement();
        processRoomObjectPlacement.mockClear();
        vi.mocked(GetRoomSessionManager).mockReset();
        vi.mocked(GetRoomEngine).mockReset();
    });

    it('places a free item, not the last one the recycler holds', () => {
        setUp(false);
        const free = { id: 7, ref: 7, category: 1, isWallItem: false, type: 10, extra: 0, stuffData: {}, locked: false };
        const held = { ...free, id: 8, ref: 8, locked: true };
        const stack = {
            getUnlockedCount: () => 1,
            getLastItem: () => held,
            getLastUnlockedItem: () => free
        } as unknown as GroupItem;

        expect(attemptItemPlacement(stack)).toBe(true);
        expect((processRoomObjectPlacement.mock.calls[0] as unknown[])[1]).toBe(7);
    });
});

describe('an object put down from the inventory', () => {
    afterEach(() => {
        vi.useRealTimers();
        cancelRoomObjectPlacement();
        processRoomObjectPlacement.mockReset();
        processRoomObjectPlacement.mockReturnValue(true);
        vi.mocked(GetRoomSessionManager).mockReset();
        vi.mocked(GetRoomEngine).mockReset();
    });

    it('brings the inventory back when the server refuses the spot', () => {
        vi.useFakeTimers();
        setUp(false);
        attemptItemPlacement(furni());
        const onReturn = vi.fn();

        settlePlacement(true, onReturn);
        expect(onReturn).not.toHaveBeenCalled();
        vi.advanceTimersByTime(PLACEMENT_ANSWER_MS);

        expect(onReturn).toHaveBeenCalledTimes(1);
        expect(getPlacingItemId()).toBe(-1);
    });

    it('leaves the inventory closed when the server took the object', () => {
        vi.useFakeTimers();
        setUp(false);
        attemptItemPlacement(furni());
        const onReturn = vi.fn();

        settlePlacement(true, onReturn);
        setPlacingItemId(-1);
        vi.advanceTimersByTime(PLACEMENT_ANSWER_MS);

        expect(onReturn).not.toHaveBeenCalled();
    });

    it('brings it back at once for a spot outside the room', () => {
        setUp(false);
        attemptBotPlacement(bot);
        const onReturn = vi.fn();

        settlePlacement(false, onReturn);

        expect(onReturn).toHaveBeenCalledTimes(1);
    });

    it('starts nothing when the room engine holds no object', () => {
        setUp(false);
        processRoomObjectPlacement.mockReturnValue(false);

        expect(attemptItemPlacement(furni())).toBe(false);
        expect(isObjectMoverRequested()).toBe(false);
        expect(getPlacingItemId()).toBe(-1);
    });
});
