/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, simpleAlert } = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>(), simpleAlert: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => {
    const names = [
        'ConsoleReadReceiptEvent',
        'ConsoleTypingComposer',
        'FriendIsTypingEvent',
        'FriendListUpdateEvent',
        'InstantMessageErrorEvent',
        'MarkConsoleReadComposer',
        'MessengerMessageAckEvent',
        'MessengerMessageEvent',
        'MessengerMessageFailedEvent',
        'NewConsoleMessageEvent',
        'RoomInviteErrorEvent',
        'RoomInviteEvent',
        'SendMessageComposer',
        'SendMessengerMessageComposer'
    ];

    return {
        ...(await importOriginal<object>()),
        ...Object.fromEntries(names.map((name) => [name, class {}])),
        MessengerMessageType: { Habbicon: 2 }
    };
});
vi.mock('@/state/useSharedHook', () => ({
    createSharedFieldsHook: (hook: () => unknown) => () => hook(),
    registerSharedHook: vi.fn(),
    useSharedHook: (hook: () => unknown) => hook()
}));
vi.mock('../events', () => ({ useMessageEvent: (type: unknown, handler: (event: unknown) => void) => handlers.set(type, handler) }));
vi.mock('../notification', () => ({ useNotificationActions: () => ({ simpleAlert }) }));
vi.mock('../translation', () => ({ useTranslation: () => ({ settings: { enabled: false }, translateIncoming: vi.fn() }) }));
vi.mock('./messenger', () => ({
    useMessengerHistory: () => ({ loadInitial: vi.fn(), loadOlder: vi.fn() }),
    useMessengerRealtime: () => ({ conversationIds: [], conversationsById: {}, historyByConversation: {} })
}));
vi.mock('./useFriends', () => ({ useFriends: () => ({ getFriend: (id: number) => (id === 7 ? { id: 7, name: 'Anna' } : null) }) }));

import { FriendIsTypingEvent, FriendListUpdateEvent, NewConsoleMessageEvent, RoomInviteErrorEvent } from '@octane/renderer';
import { useMessenger } from './useMessenger';

const typing = (senderId: number, isTyping = true) => ({ getParser: () => ({ senderId, isTyping }) });

describe('useMessenger typing indicator', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('drops the indicator when a message from that friend arrives', () => {
        const { result } = renderHook(() => useMessenger());

        act(() => handlers.get(FriendIsTypingEvent)(typing(5)));
        expect(result.current.typingUserIds).toEqual([5]);

        act(() => handlers.get(NewConsoleMessageEvent)({ getParser: () => ({ senderId: 5, messageText: 'hi', secondsSinceSent: 0, extraData: null }) }));

        expect(result.current.typingUserIds).toEqual([]);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('clears the typing timers on unmount', () => {
        const { unmount } = renderHook(() => useMessenger());
        const timersBefore = vi.getTimerCount();

        act(() => handlers.get(FriendIsTypingEvent)(typing(5)));
        act(() => handlers.get(FriendIsTypingEvent)(typing(6)));
        expect(vi.getTimerCount()).toBe(timersBefore + 2);

        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });
});

describe('useMessenger room invite error', () => {
    it('names the friends the invite did not reach', () => {
        simpleAlert.mockClear();
        renderHook(() => useMessenger());

        act(() => handlers.get(RoomInviteErrorEvent)({ getParser: () => ({ failedRecipients: [7, 9] }) }));

        expect(simpleAlert).toHaveBeenCalledOnce();
        expect(simpleAlert.mock.calls[0][0]).toContain('Anna, 9');
        expect(simpleAlert.mock.calls[0][0]).not.toContain('%names%');
    });

    it('closes the conversation with somebody who is no friend any more', () => {
        const { result } = renderHook(() => useMessenger());

        act(() => handlers.get(NewConsoleMessageEvent)({ getParser: () => ({ senderId: 7, messageText: 'hi', secondsSinceSent: 0, extraData: null }) }));
        expect(result.current.messageThreads).toHaveLength(1);

        act(() => handlers.get(FriendListUpdateEvent)({ getParser: () => ({ updatedFriends: [], removedFriendIds: [7] }) }));
        expect(result.current.messageThreads).toHaveLength(0);
    });
});
