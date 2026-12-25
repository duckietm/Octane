import { RoomObjectType } from '@octane/renderer';
import { describe, expect, it, vi } from 'vitest';
import { ChatEntryType } from './ChatEntryType';
import { ChatHistoryCurrentDate } from './ChatHistoryCurrentDate';
import { buildChatEntryKeys, chatHistoryMinute, isMemoryOnlyChatEntry, slimChatEntriesForStorage, trimChatHistory } from './ChatHistoryEntries';
import type { IChatEntry } from './IChatEntry';

const line = (id: number, entityType?: number): IChatEntry => ({
    id,
    webId: 1,
    entityId: 1,
    name: 'x',
    roomId: 1,
    timestamp: '10:00:00',
    type: ChatEntryType.TYPE_CHAT,
    entityType
});

describe('chat history entries', () => {
    it('keeps pets and bots in memory only', () => {
        expect([RoomObjectType.PET, RoomObjectType.BOT, RoomObjectType.RENTABLE_BOT].every((type) => isMemoryOnlyChatEntry(line(1, type)))).toBe(true);
        expect(isMemoryOnlyChatEntry(line(1, RoomObjectType.USER))).toBe(false);
        expect(isMemoryOnlyChatEntry(line(1))).toBe(false);
    });

    it('stores the players only, without their pictures', () => {
        const stored = slimChatEntriesForStorage([{ ...line(1, RoomObjectType.USER), imageUrl: 'data:' }, line(2, RoomObjectType.BOT), line(3)]);

        expect(stored.map((entry) => [entry.id, entry.imageUrl])).toEqual([
            [1, undefined],
            [3, undefined]
        ]);
    });

    it('never lets pets push out what players said', () => {
        const entries = [line(0, RoomObjectType.USER), line(1, RoomObjectType.PET), line(2, RoomObjectType.PET), line(3, RoomObjectType.USER)];

        expect(trimChatHistory(entries, 2, 1).map((entry) => entry.id)).toEqual([0, 2, 3]);
        expect(trimChatHistory(entries, 1, 2).map((entry) => entry.id)).toEqual([1, 2, 3]);
        expect(trimChatHistory(entries, 2, 2)).toBe(entries);
    });

    it('gives a line the same key when older lines are dropped', () => {
        const entries = [line(4), line(5), line(6), line(6)];

        expect(buildChatEntryKeys(entries)).toEqual(['4', '5', '6', '6-1']);
        expect(buildChatEntryKeys(entries.slice(1))).toEqual(['5', '6', '6-1']);
    });

    it('writes the time with seconds and reads the minute from old and new times', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 0, 2, 9, 5, 7));

        expect(ChatHistoryCurrentDate()).toBe('09:05:07');
        expect([chatHistoryMinute('09:05:07'), chatHistoryMinute('09:05')]).toEqual(['09:05', '09:05']);

        vi.useRealTimers();
    });
});
