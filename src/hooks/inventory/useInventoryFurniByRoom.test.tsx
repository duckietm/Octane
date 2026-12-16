import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const handlers = new Map<unknown, (event: unknown) => void>();
const sent: unknown[] = [];

vi.mock('../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: (composer: unknown) => sent.push(composer)
}));
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler)
}));

import { FurniRoomPickedUpEvent, PickUpFurniFromRoomComposer } from '@octane/renderer';
import { FURNI_ROOM_PICK_UP_TIMEOUT_MS, useInventoryFurniByRoom } from './useInventoryFurniByRoom';

// The test mock keeps the room id the composer was made with.
const pickUps = () => sent.filter((composer) => composer instanceof PickUpFurniFromRoomComposer) as unknown as { roomId: number }[];

describe('useInventoryFurniByRoom pick up', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        handlers.clear();
        sent.length = 0;
    });

    afterEach(() => vi.useRealTimers());

    it('sends one pick up at a time until the server answers', () => {
        const { result } = renderHook(() => useInventoryFurniByRoom(vi.fn()));

        act(() => result.current.pickUp(5));
        act(() => result.current.pickUp(6));

        expect(pickUps().map((composer) => composer.roomId)).toEqual([5]);
        expect(result.current.pendingRoomId).toBe(5);

        act(() => handlers.get(FurniRoomPickedUpEvent)?.({ getParser: () => ({ roomId: 5, result: 0 }) }));

        expect(result.current.pendingRoomId).toBe(-1);

        act(() => result.current.pickUp(6));

        expect(pickUps().map((composer) => composer.roomId)).toEqual([5, 6]);
    });

    it('lets the buttons work again when no answer comes', () => {
        const { result } = renderHook(() => useInventoryFurniByRoom(vi.fn()));

        act(() => result.current.pickUp(5));
        act(() => {
            vi.advanceTimersByTime(FURNI_ROOM_PICK_UP_TIMEOUT_MS);
        });

        expect(result.current.pendingRoomId).toBe(-1);

        act(() => result.current.pickUp(5));

        expect(pickUps()).toHaveLength(2);
    });
});
