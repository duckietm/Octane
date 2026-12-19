import { GetGuestRoomResultEvent, NewConsoleMessageEvent, RoomInviteEvent, RoomSessionEvent } from '@octane/renderer';
import { useMemo, useState } from 'react';
import { createSharedFieldsHook, registerSharedHook } from '@/state/useSharedHook';
import {
    ChatEntryType,
    ChatHistoryCurrentDate,
    GetConfigurationValue,
    GetRoomSession,
    type IChatEntry,
    type IRoomHistoryEntry,
    MessengerHistoryCurrentDate,
    ROOM_HISTORY_KEY
} from '../../api';
import { useMessageEvent, useOctaneEvent } from '../events';
import { discardAccountLocalStorage, useAccountLocalStorage } from '../useLocalStorage';

const ROOM_HISTORY_MAX = 10;
const MESSENGER_HISTORY_MAX = 1000;

let CHAT_HISTORY_COUNTER: number = 0;
let MESSENGER_HISTORY_COUNTER: number = 0;

// Stored per account (`key#<user id>`), so another account on the same browser never reads this one's chat.
// ROOM_HISTORY_KEY is the room tools' list of visited rooms: it goes at logout too.
const CHAT_HISTORY_STORAGE_KEYS = ['chatHistory', 'roomHistory', 'messengerHistory', 'needsRoomInsert', ROOM_HISTORY_KEY];

export const ClearStoredChatHistory = () => {
    CHAT_HISTORY_COUNTER = 0;
    MESSENGER_HISTORY_COUNTER = 0;

    // Every account's stored history and the live state: the in-memory history was otherwise written back by the next
    // pending write.
    discardAccountLocalStorage(CHAT_HISTORY_STORAGE_KEYS);
};

/**
 * Project a list of chat entries to the slim shape we want to persist in
 * localStorage. `imageUrl` is a base64 data URL of the avatar / pet head
 * (10-50 KB each) - keeping it in storage blows past the browser quota
 * inside minutes in a pet-heavy room. The avatar can always be re-rendered
 * from `look` via ChatBubbleUtilities.getUserImage(), and pet images are
 * regenerated from the bubble flow when needed; we just don't restore
 * head thumbnails for entries loaded from a previous session.
 *
 * `style` / `chatType` / `color` are kept because they're tiny but
 * meaningful for re-rendering the bubble. Translation fields are kept
 * because they're already text.
 */
const slimChatEntriesForStorage = (entries: IChatEntry[]): IChatEntry[] => entries.map((entry) => (entry.imageUrl ? { ...entry, imageUrl: undefined } : entry));

const useChatHistoryState = () => {
    const [chatHistory, setChatHistory] = useAccountLocalStorage<IChatEntry[]>('chatHistory', [], { toStorage: slimChatEntriesForStorage });
    const [roomHistory, setRoomHistory] = useAccountLocalStorage<IRoomHistoryEntry[]>('roomHistory', []);
    const [messengerHistory, setMessengerHistory] = useAccountLocalStorage<IChatEntry[]>('messengerHistory', [], { toStorage: slimChatEntriesForStorage });
    const [needsRoomInsert, setNeedsRoomInsert] = useAccountLocalStorage('needsRoomInsert', false);

    // Stored entries survive a reload; the module counter does not. New ids go above the restored range, so an
    // update (translation, avatar image) never lands on an older entry that has the same id.
    const nextChatId = useMemo(() => chatHistory.reduce((next, entry) => Math.max(next, (entry.id ?? -1) + 1), 0), [chatHistory]);
    // The stored messenger entries keep their ids across a reload: counting from 0 again gave new entries ids the
    // stored ones already had, and the report list keyed by id mixed them up.
    const nextMessengerId = useMemo(() => messengerHistory.reduce((next, entry) => Math.max(next, (entry.id ?? -1) + 1), 0), [messengerHistory]);

    const addChatEntry = (entry: IChatEntry) => {
        CHAT_HISTORY_COUNTER = Math.max(CHAT_HISTORY_COUNTER, nextChatId);
        entry.id = CHAT_HISTORY_COUNTER++;

        setChatHistory((prevValue) => {
            const newValue = [...prevValue];

            newValue.push(entry);

            // Several messages over a lowered limit all go, not one per new message.
            while (newValue.length > GetConfigurationValue<number>('chat.history.max.items', 1000)) newValue.shift();

            return newValue;
        });

        return entry.id;
    };

    const updateChatEntry = (entryId: number, partial: Partial<IChatEntry>) => {
        if (entryId < 0) return;

        setChatHistory((prevValue) => {
            const index = prevValue.findIndex((entry) => entry.id === entryId);

            if (index === -1) return prevValue;

            const newValue = [...prevValue];

            newValue[index] = { ...newValue[index], ...partial };

            return newValue;
        });
    };

    const clearChatHistory = () => setChatHistory([]);

    const addRoomHistoryEntry = (entry: IRoomHistoryEntry) => {
        setRoomHistory((prevValue) => {
            const newValue = [...prevValue];

            newValue.push(entry);

            if (newValue.length > ROOM_HISTORY_MAX) newValue.shift();

            return newValue;
        });
    };

    const addMessengerEntry = (entry: IChatEntry) => {
        MESSENGER_HISTORY_COUNTER = Math.max(MESSENGER_HISTORY_COUNTER, nextMessengerId);
        entry.id = MESSENGER_HISTORY_COUNTER++;

        setMessengerHistory((prevValue) => {
            const newValue = [...prevValue];

            newValue.push(entry);

            if (newValue.length > MESSENGER_HISTORY_MAX) newValue.shift();

            return newValue;
        });
    };

    useOctaneEvent<RoomSessionEvent>(RoomSessionEvent.STARTED, (event) => setNeedsRoomInsert(true));

    useMessageEvent<GetGuestRoomResultEvent>(GetGuestRoomResultEvent, (event) => {
        if (!needsRoomInsert) return;

        const parser = event.getParser();

        // Only the entry of the room the player is in: a room-link furni or a forward asks for another room's info,
        // which the server answers as an entry too, and filed the next chat under that room.
        if (!parser.roomEnter || parser.data.roomId !== GetRoomSession()?.roomId) return;

        if (roomHistory.length && roomHistory[roomHistory.length - 1].id === parser.data.roomId) {
            // Back in the same room: no new divider, and the marker is used up (it stayed on for the next room info).
            setNeedsRoomInsert(false);
            return;
        }

        addChatEntry({
            id: -1,
            webId: -1,
            entityId: -1,
            name: parser.data.roomName,
            timestamp: ChatHistoryCurrentDate(),
            type: ChatEntryType.TYPE_ROOM_INFO,
            roomId: parser.data.roomId
        });

        addRoomHistoryEntry({ id: parser.data.roomId, name: parser.data.roomName });

        setNeedsRoomInsert(false);
    });

    useMessageEvent<NewConsoleMessageEvent>(NewConsoleMessageEvent, (event) => {
        const parser = event.getParser();

        addMessengerEntry({
            id: -1,
            webId: parser.senderId,
            entityId: -1,
            name: '',
            message: parser.messageText,
            roomId: -1,
            timestamp: MessengerHistoryCurrentDate(parser.secondsSinceSent),
            type: ChatEntryType.TYPE_IM
        });
    });

    useMessageEvent<RoomInviteEvent>(RoomInviteEvent, (event) => {
        const parser = event.getParser();

        addMessengerEntry({
            id: -1,
            webId: parser.senderId,
            entityId: -1,
            name: '',
            message: parser.messageText,
            roomId: -1,
            timestamp: MessengerHistoryCurrentDate(),
            type: ChatEntryType.TYPE_IM
        });
    });

    return { addChatEntry, updateChatEntry, clearChatHistory, chatHistory, roomHistory, messengerHistory };
};

export const useChatHistory = createSharedFieldsHook(useChatHistoryState);

registerSharedHook(useChatHistoryState);
