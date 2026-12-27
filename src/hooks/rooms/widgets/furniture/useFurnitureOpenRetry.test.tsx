/* @vitest-environment jsdom */
import { RoomEngineTriggerWidgetEvent } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, openGift } = vi.hoisted(() => ({ handlers: new Map<unknown, ((event: unknown) => void)[]>(), openGift: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => {
    const original = await importOriginal<Record<string, unknown>>();
    const roomObject = { model: { getValue: () => '' } };

    return {
        ...original,
        RoomSessionPresentEvent: { RSPE_PRESENT_OPENED: 'opened' },
        GetRoomEngine: () => ({ activeRoomId: 1, getRoomObject: () => roomObject, changeObjectModelData: vi.fn() }),
        GetSessionDataManager: () => ({ getFloorItemData: (): unknown => null })
    };
});
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GetRoomSession: () => ({ isRoomOwner: true, openGift }),
    IsOwnerOfFurniture: () => true
}));
vi.mock('../../../events', () => ({
    useOctaneEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, [handler, ...(handlers.get(type) ?? [])])
}));
vi.mock('../../engine', () => ({ useFurniRemovedEvent: vi.fn() }));
vi.mock('../../useRoom', () => ({ useRoom: () => ({ roomSession: { openGift } }) }));

import { useFurnitureEcotronBoxWidget } from './useFurnitureEcotronBoxWidget';
import { useFurniturePresentWidget } from './useFurniturePresentWidget';

describe('a box the server never answers', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        openGift.mockReset();
        handlers.clear();
    });

    afterEach(() => vi.useRealTimers());

    const clickThrice = (type: unknown, open: () => void) => {
        act(() => {
            for (const handler of handlers.get(type) ?? []) handler({ roomId: 1, objectId: 7, category: 10 });
        });
        act(() => open());
        act(() => open());
        expect(openGift).toHaveBeenCalledTimes(1);

        act(() => vi.advanceTimersByTime(10_000));
        act(() => open());
        expect(openGift).toHaveBeenCalledTimes(2);
    };

    it('lets an Ecotron box be opened again after a while', () => {
        const { result } = renderHook(() => useFurnitureEcotronBoxWidget());

        clickThrice(RoomEngineTriggerWidgetEvent.REQUEST_ECOTRONBOX, () => result.current.open());
    });

    it('lets a present be opened again after a while', () => {
        const { result } = renderHook(() => useFurniturePresentWidget());

        clickThrice(RoomEngineTriggerWidgetEvent.REQUEST_PRESENT, () => result.current.openPresent());
    });
});
