/* @vitest-environment jsdom */
import { describe, expect, it, vi } from 'vitest';
import { initialMessengerState, type MessengerAction, type MessengerState, messengerReducer } from '../../../api';
import { createMessengerHistoryController } from '.';

describe('messenger controllers', () => {
    it('does not request the same history cursor twice while loading', () => {
        let state: MessengerState = { ...initialMessengerState, historyByConversation: { 7: { loading: false, loaded: true, hasMore: true, error: false } } };
        const send = vi.fn();
        const dispatch = (action: MessengerAction) => {
            state = messengerReducer(state, action);
        };
        const controller = createMessengerHistoryController(
            () => state,
            dispatch,
            send,
            (conversationId, beforeMessageId, limit) => ({ conversationId, beforeMessageId, limit })
        );

        controller.loadOlder(7);
        controller.loadOlder(7);

        expect(send).toHaveBeenCalledTimes(1);
    });

    it('does not request server history for a direct draft', () => {
        const send = vi.fn();
        const controller = createMessengerHistoryController(
            () => initialMessengerState,
            vi.fn(),
            send,
            () => ({})
        );

        controller.loadInitial(-12);

        expect(send).not.toHaveBeenCalled();
    });
});
