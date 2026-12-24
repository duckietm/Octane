/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers } = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...Object.fromEntries(
        [
            'FurnitureListAddOrUpdateEvent',
            'FurnitureListEvent',
            'FurnitureListInvalidateEvent',
            'FurnitureListRemovedEvent',
            'FurnitureListRemoveMultipleEvent',
            'TradingAcceptEvent',
            'TradingCloseEvent',
            'TradingCompletedEvent',
            'TradingConfirmationEvent',
            'TradingListItemEvent',
            'TradingNotOpenEvent',
            'TradingOpenEvent',
            'TradingOpenFailedEvent',
            'TradingOtherNotAllowedEvent',
            'TradingYouAreNotAllowedEvent'
        ].map((name) => [name, class {}])
    ),
    TradingCloseParser: { ERROR_WHILE_COMMIT: 1 },
    GetSessionDataManager: () => ({ userId: 1 })
}));
vi.mock('@/state/useSharedHook', () => ({
    createSharedFieldsHook: (hook: () => unknown) => () => hook(),
    registerSharedHook: vi.fn(),
    useSharedHook: (hook: () => unknown) => hook()
}));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    GetRoomSession: () => null,
    SendMessageComposer: vi.fn()
}));
vi.mock('../events', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler) }));
vi.mock('../notification', () => ({ useNotificationActions: () => ({ simpleAlert: vi.fn(), showTradeAlert: vi.fn() }) }));
vi.mock('./useInventoryUnseenTracker', () => ({ useInventoryUnseenTracker: () => ({ isUnseen: () => false, resetCategory: () => false }) }));

import { FurnitureListComposer, FurnitureListInvalidateEvent, TradingCloseEvent, TradingOpenEvent } from '@octane/renderer';
import { SendMessageComposer } from '../../api';
import { useInventoryTrade } from './useInventoryTrade';

const openTrade = () =>
    act(() => handlers.get(TradingOpenEvent)({ getParser: () => ({ userID: 1, otherUserID: 2, userCanTrade: true, otherUserCanTrade: true }) }));
const listRequests = () => vi.mocked(SendMessageComposer).mock.calls.filter(([composer]) => composer instanceof FurnitureListComposer).length;

describe('the furni list of a normal trade', () => {
    beforeEach(() => vi.clearAllMocks());

    it('is asked for when the trade opens before the inventory was ever shown', () => {
        renderHook(() => useInventoryTrade());

        expect(listRequests()).toBe(0);

        openTrade();

        expect(listRequests()).toBe(1);
    });

    it('is asked for again at the next trade after the server handed an offer back', () => {
        renderHook(() => useInventoryTrade());
        openTrade();

        act(() => {
            handlers.get(FurnitureListInvalidateEvent)({});
            handlers.get(TradingCloseEvent)({ getParser: () => ({ reason: 0, userID: 2 }) });
        });

        openTrade();

        expect(listRequests()).toBe(2);
    });
});
