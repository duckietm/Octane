import { RequestMessengerHistoryComposer } from '@octane/renderer';
import { type MessengerState, selectMessages } from '../../../api';
import type { MessengerAction } from '../../../api/friends/messenger/messengerReducer';

type Dispatch = (action: MessengerAction) => void;
type Send = (composer: object) => void;

export const createMessengerHistoryController = (
    getState: () => MessengerState,
    dispatch: Dispatch,
    send: Send,
    makeRequest: (conversationId: number, beforeMessageId: number, limit: number) => object = (conversationId, beforeMessageId, limit) =>
        new RequestMessengerHistoryComposer(conversationId, beforeMessageId, limit)
) => ({
    loadInitial(conversationId: number) {
        if (conversationId <= 0) return;
        const history = getState().historyByConversation[conversationId];
        if (history?.loading || history?.loaded) return;
        dispatch({ type: 'historyLoading', conversationId });
        send(makeRequest(conversationId, 0, 50));
    },
    loadOlder(conversationId: number) {
        const state = getState();
        const history = state.historyByConversation[conversationId];
        if (history?.loading || history?.hasMore === false) return;
        const beforeMessageId = selectMessages(state, conversationId).find((message) => message.id > 0)?.id || 0;
        dispatch({ type: 'historyLoading', conversationId });
        send(makeRequest(conversationId, beforeMessageId, 30));
    }
});
