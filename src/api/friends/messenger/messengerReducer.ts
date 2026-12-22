import type { MessengerConversation, MessengerHistoryState } from './MessengerConversation';
import type { MessengerMessage } from './MessengerMessage';

export interface MessengerState {
    selectedConversationId: number;
    conversationIds: number[];
    conversationsById: Record<number, MessengerConversation>;
    messagesByKey: Record<string, MessengerMessage>;
    messageKeysByConversation: Record<number, string[]>;
    historyByConversation: Record<number, MessengerHistoryState>;
}

export const initialMessengerState: MessengerState = {
    selectedConversationId: 0,
    conversationIds: [],
    conversationsById: {},
    messagesByKey: {},
    messageKeysByConversation: {},
    historyByConversation: {}
};

export type MessengerAction =
    | { type: 'summariesLoaded'; conversations: MessengerConversation[] }
    | { type: 'historyLoading'; conversationId: number }
    | { type: 'historyLoaded'; conversationId: number; messages: MessengerMessage[]; hasMore: boolean }
    | { type: 'historyFailed'; conversationId: number }
    | { type: 'messageReceived'; message: MessengerMessage }
    | { type: 'readCursorAdvanced'; conversationId: number; readerId: number; messageId: number; ownUserId: number };

const keyFor = (message: MessengerMessage) => (message.id > 0 ? `server:${message.id}` : `client:${message.clientId}`);
const isStaffChat = (conversation: MessengerConversation) => conversation.name.trim().toLocaleLowerCase() === 'staff chat';

const insertMessage = (state: MessengerState, message: MessengerMessage): MessengerState => {
    const key = keyFor(message);
    const currentKeys = state.messageKeysByConversation[message.conversationId] || [];
    if (state.messagesByKey[key]) return state;

    const keys = [...currentKeys, key].sort((a, b) => {
        const left = a === key ? message : state.messagesByKey[a];
        const right = b === key ? message : state.messagesByKey[b];
        return left.createdAt - right.createdAt || left.id - right.id;
    });

    return {
        ...state,
        messagesByKey: { ...state.messagesByKey, [key]: message },
        messageKeysByConversation: { ...state.messageKeysByConversation, [message.conversationId]: keys }
    };
};

export const messengerReducer = (state: MessengerState, action: MessengerAction): MessengerState => {
    switch (action.type) {
        case 'summariesLoaded': {
            // The server may list the staff chat more than once: only its most recent copy is kept.
            const serverConversations: MessengerConversation[] = [];

            for (const conversation of action.conversations) {
                const duplicateIndex = isStaffChat(conversation) ? serverConversations.findIndex(isStaffChat) : -1;

                if (duplicateIndex === -1) serverConversations.push(conversation);
                else if (serverConversations[duplicateIndex].updatedAt < conversation.updatedAt) serverConversations[duplicateIndex] = conversation;
            }

            const serverIds = serverConversations.map((item) => item.id);
            const preservedIds = state.conversationIds.filter((id) => {
                if (serverIds.indexOf(id) !== -1) return false;
                const existing = state.conversationsById[id];
                return !existing || !isStaffChat(existing) || !serverConversations.some(isStaffChat);
            });

            return {
                ...state,
                conversationIds: [...serverIds, ...preservedIds],
                conversationsById: {
                    ...state.conversationsById,
                    ...Object.fromEntries(serverConversations.map((item) => [item.id, item]))
                }
            };
        }
        case 'historyLoading':
            return {
                ...state,
                historyByConversation: {
                    ...state.historyByConversation,
                    [action.conversationId]: {
                        ...(state.historyByConversation[action.conversationId] || { loaded: false, hasMore: true }),
                        loading: true,
                        error: false
                    }
                }
            };
        case 'historyLoaded': {
            let next = state;
            action.messages.forEach((message) => {
                next = insertMessage(next, message);
            });
            return {
                ...next,
                historyByConversation: {
                    ...next.historyByConversation,
                    [action.conversationId]: { loading: false, loaded: true, hasMore: action.hasMore, error: false }
                }
            };
        }
        case 'historyFailed':
            return {
                ...state,
                historyByConversation: {
                    ...state.historyByConversation,
                    [action.conversationId]: {
                        ...(state.historyByConversation[action.conversationId] || { loaded: false, hasMore: true }),
                        loading: false,
                        error: true
                    }
                }
            };
        case 'messageReceived': {
            if (state.messagesByKey[keyFor(action.message)]) return state;
            const next = insertMessage(state, action.message);
            const conversation = next.conversationsById[action.message.conversationId];
            if (!conversation) return next;
            return {
                ...next,
                conversationsById: {
                    ...next.conversationsById,
                    [conversation.id]: {
                        ...conversation,
                        lastMessageId: action.message.id,
                        unreadCount: conversation.unreadCount + 1,
                        updatedAt: action.message.createdAt
                    }
                }
            };
        }
        case 'readCursorAdvanced': {
            const messagesByKey = { ...state.messagesByKey };
            (state.messageKeysByConversation[action.conversationId] || []).forEach((key) => {
                const message = messagesByKey[key];
                if (message.senderId === action.ownUserId && message.id > 0 && message.id <= action.messageId)
                    messagesByKey[key] = { ...message, status: 'read' };
            });
            const conversation = state.conversationsById[action.conversationId];
            const conversationsById =
                action.readerId === action.ownUserId && conversation
                    ? { ...state.conversationsById, [conversation.id]: { ...conversation, unreadCount: 0 } }
                    : state.conversationsById;
            return { ...state, messagesByKey, conversationsById };
        }
        default:
            return state;
    }
};
