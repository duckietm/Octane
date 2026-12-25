/* @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    messageHandlers: new Map<unknown, (event: unknown) => void>(),
    removed: { active: false, handler: null as ((event: unknown) => void) | null }
}));

vi.mock('@octane/renderer', () => ({
    FriendFurniConfirmLockMessageComposer: class {},
    GetRoomEngine: () => ({ getRoomObject: () => null }),
    LoveLockFurniFinishedEvent: class {},
    LoveLockFurniFriendConfirmedEvent: class {},
    LoveLockFurniStartEvent: class {},
    RoomEngineTriggerWidgetEvent: { REQUEST_FRIEND_FURNITURE_ENGRAVING: 'engraving' },
    RoomObjectVariable: {}
}));

vi.mock('../../../../api', () => ({ SendMessageComposer: vi.fn() }));

vi.mock('../../../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.messageHandlers.set(type, handler),
    useOctaneEvent: () => undefined
}));

vi.mock('../../engine', () => ({
    useFurniRemovedEvent: (active: boolean, handler: (event: unknown) => void) => {
        mocks.removed.active = active;
        mocks.removed.handler = handler;
    }
}));

import { LoveLockFurniFriendConfirmedEvent, LoveLockFurniStartEvent } from '@octane/renderer';
import { useFurnitureFriendFurniWidget } from './useFurnitureFriendFurniWidget';

describe('useFurnitureFriendFurniWidget', () => {
    beforeEach(() => {
        mocks.messageHandlers.clear();
        mocks.removed.active = false;
        mocks.removed.handler = null;
    });

    it('closes the lock question when its furni is removed', () => {
        const { result } = renderHook(() => useFurnitureFriendFurniWidget());

        act(() => mocks.messageHandlers.get(LoveLockFurniStartEvent)?.({ getParser: () => ({ furniId: 42, start: true }) }));
        expect(result.current.objectId).toBe(42);
        expect(mocks.removed.active).toBe(true);

        act(() => mocks.removed.handler?.({ id: 7, category: 10 }));
        expect(result.current.objectId).toBe(42);

        act(() => mocks.removed.handler?.({ id: 42, category: 10 }));
        expect(result.current.objectId).toBe(-1);
        expect(result.current.stage).toBe(0);
    });

    it('tells the second player only once the other really confirmed', () => {
        const { result } = renderHook(() => useFurnitureFriendFurniWidget());

        act(() => mocks.messageHandlers.get(LoveLockFurniStartEvent)?.({ getParser: () => ({ furniId: 42, start: false }) }));
        expect(result.current.stage).toBe(1);

        act(() => mocks.messageHandlers.get(LoveLockFurniFriendConfirmedEvent)?.({}));
        expect(result.current.stage).toBe(2);
    });
});
