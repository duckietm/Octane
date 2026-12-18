/* @vitest-environment jsdom */

import { RoomObjectCategory, WiredClickUserResponseEvent, WiredFurniContextMenuEvent, WiredUserSelectedComposer } from '@octane/renderer';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    send: vi.fn(),
    selected: null as ((event: { id: number; category: number }) => void) | null,
    deselected: null as (() => void) | null,
    messages: new Map<unknown, (event: { getParser: () => unknown }) => void>()
}));

vi.mock('../../../api', () => ({
    SendMessageComposer: mocks.send,
    RoomWidgetUpdateRoomObjectEvent: { FURNI_REMOVED: 'RWUROE_FURNI_REMOVED', USER_REMOVED: 'RWUROE_USER_REMOVED' }
}));

vi.mock('../../events', () => ({
    useOctaneEvent: () => {},
    useUiEvent: () => {},
    useMessageEvent: (type: unknown, handler: (event: { getParser: () => unknown }) => void) => mocks.messages.set(type, handler)
}));

vi.mock('../engine', () => ({
    useObjectSelectedEvent: (handler: (event: { id: number; category: number }) => void) => {
        mocks.selected = handler;
    },
    useObjectDeselectedEvent: (handler: () => void) => {
        mocks.deselected = handler;
    }
}));

import { useWiredContextMenuEvents } from './useWiredContextMenuEvents';
import { useWiredContextMenuStore } from './wiredContextMenuStore';

const ITEMS = [{ id: 7, text: 'Wave', enabled: true }];

describe('useWiredContextMenuEvents', () => {
    beforeEach(() => {
        mocks.send.mockClear();
        mocks.messages.clear();
        useWiredContextMenuStore.getState().reset();
        renderHook(() => useWiredContextMenuEvents());
    });

    it('asks for the unit menu only while the room has a click-user wired', () => {
        mocks.selected?.({ id: 4, category: RoomObjectCategory.UNIT });
        expect(mocks.send).not.toHaveBeenCalled();

        useWiredContextMenuStore.getState().setRequiresUserClickResponse(true);
        mocks.selected?.({ id: 4, category: RoomObjectCategory.UNIT });

        expect(mocks.send).toHaveBeenCalledTimes(1);
        expect(mocks.send.mock.calls[0][0]).toBeInstanceOf(WiredUserSelectedComposer);
    });

    it('keeps the unit menu of the still-selected unit only', () => {
        mocks.selected?.({ id: 4, category: RoomObjectCategory.UNIT });
        const receive = mocks.messages.get(WiredClickUserResponseEvent);

        receive?.({ getParser: () => ({ index: 5, openMenu: true, items: ITEMS }) });
        expect(useWiredContextMenuStore.getState().unitMenu).toBeNull();

        receive?.({ getParser: () => ({ index: 4, openMenu: true, items: ITEMS }) });
        expect(useWiredContextMenuStore.getState().unitMenu).toMatchObject({ roomIndex: 4, openMenu: true, items: ITEMS });

        mocks.deselected?.();
        expect(useWiredContextMenuStore.getState().unitMenu).toBeNull();
    });

    it('keeps the furni menu of the selected floor or wall furni, signed by kind', () => {
        const receive = mocks.messages.get(WiredFurniContextMenuEvent);

        mocks.selected?.({ id: 12, category: RoomObjectCategory.WALL });
        receive?.({ getParser: () => ({ id: 12, items: ITEMS }) });
        expect(useWiredContextMenuStore.getState().furniMenu).toBeNull();

        receive?.({ getParser: () => ({ id: -12, items: ITEMS }) });
        expect(useWiredContextMenuStore.getState().furniMenu).toMatchObject({ id: -12, items: ITEMS });

        mocks.selected?.({ id: 3, category: RoomObjectCategory.FLOOR });
        expect(useWiredContextMenuStore.getState().furniMenu).toBeNull();
    });
});
