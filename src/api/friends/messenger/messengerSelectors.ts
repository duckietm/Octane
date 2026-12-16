import { MessengerState } from './messengerReducer';

export const selectMessages = (state: MessengerState, conversationId: number) =>
    (state.messageKeysByConversation[conversationId] || []).map((key) => state.messagesByKey[key]).filter(Boolean);
