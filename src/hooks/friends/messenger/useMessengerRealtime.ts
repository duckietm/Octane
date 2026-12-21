import {
    GetSessionDataManager,
    MessengerConversationsEvent,
    MessengerHistoryEvent,
    MessengerMessageEvent,
    MessengerReadCursorEvent,
    RequestMessengerConversationsComposer
} from '@octane/renderer';
import { useEffect } from 'react';
import { type MessengerMessage, SendMessageComposer as SendPacket } from '../../../api';
import { useMessageEvent } from '../../events';
import { useMessengerStore } from './useMessengerStore';

export const useMessengerRealtime = () => {
    const { state, dispatch } = useMessengerStore();

    useEffect(() => {
        SendPacket(new RequestMessengerConversationsComposer());
    }, []);
    useMessageEvent<MessengerConversationsEvent>(MessengerConversationsEvent, (event) =>
        dispatch({ type: 'summariesLoaded', conversations: event.getParser().conversations })
    );
    useMessageEvent<MessengerHistoryEvent>(MessengerHistoryEvent, (event) => {
        const parser = event.getParser();
        const messages = parser.messages.map((message) => ({ ...message, clientId: null, status: 'sent' as const }) satisfies MessengerMessage);
        dispatch({ type: 'historyLoaded', conversationId: parser.conversationId, messages, hasMore: parser.hasMore });
    });
    useMessageEvent<MessengerMessageEvent>(MessengerMessageEvent, (event) => {
        dispatch({ type: 'messageReceived', message: { ...event.getParser().message, clientId: null, status: 'sent' } });
        SendPacket(new RequestMessengerConversationsComposer());
    });
    useMessageEvent<MessengerReadCursorEvent>(MessengerReadCursorEvent, (event) => {
        const parser = event.getParser();
        dispatch({
            type: 'readCursorAdvanced',
            conversationId: parser.conversationId,
            readerId: parser.readerId,
            messageId: parser.messageId,
            ownUserId: GetSessionDataManager().userId
        });
    });

    return state;
};
