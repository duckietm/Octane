import { RoomObjectType } from '@octane/renderer';
import { ChatEntryType } from './ChatEntryType';
import type { IChatEntry } from './IChatEntry';

/** How many lines of pets and bots the history keeps beside the players' lines. */
export const CHAT_HISTORY_MEMORY_LINES_MAX = 250;

/** A line of a pet or a bot: shown for as long as the client is open, never written to the browser's storage. */
export const isMemoryOnlyChatEntry = (entry: Pick<IChatEntry, 'type' | 'entityType'>): boolean =>
    entry.type === ChatEntryType.TYPE_CHAT &&
    (entry.entityType === RoomObjectType.PET || entry.entityType === RoomObjectType.BOT || entry.entityType === RoomObjectType.RENTABLE_BOT);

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
 *
 * Lines of pets and bots stay out altogether: a pet-heavy room would fill the storage with them.
 */
export const slimChatEntriesForStorage = (entries: IChatEntry[]): IChatEntry[] =>
    entries.filter((entry) => !isMemoryOnlyChatEntry(entry)).map((entry) => (entry.imageUrl ? { ...entry, imageUrl: undefined } : entry));

/**
 * Drops the oldest lines over the limit. Pets and bots have a limit of their own, so a room full of them never pushes
 * out what the players said.
 */
export const trimChatHistory = (entries: IChatEntry[], max: number, memoryMax: number = CHAT_HISTORY_MEMORY_LINES_MAX): IChatEntry[] => {
    const memoryLines = entries.reduce((count, entry) => count + (isMemoryOnlyChatEntry(entry) ? 1 : 0), 0);
    let dropMemory = Math.max(0, memoryLines - memoryMax);
    let dropKept = Math.max(0, entries.length - memoryLines - max);

    if (!dropMemory && !dropKept) return entries;

    return entries.filter((entry) => {
        if (isMemoryOnlyChatEntry(entry)) return dropMemory-- <= 0;

        return dropKept-- <= 0;
    });
};

/**
 * A list key per line that stays the same when older lines are dropped: the line's id, with a number behind it for the
 * rare line that shares one. Keys with the place in the list rebuilt every row, and lost the reader's place, on each
 * new line once the history was full.
 */
export const buildChatEntryKeys = (entries: ReadonlyArray<Pick<IChatEntry, 'id'>>): string[] => {
    const seen = new Map<number, number>();

    return entries.map(({ id }) => {
        const count = seen.get(id) ?? 0;

        seen.set(id, count + 1);

        return count ? `${id}-${count}` : `${id}`;
    });
};

/** The hours and minutes of a history time (`HH:MM:SS`; lines of older clients have no seconds). */
export const chatHistoryMinute = (timestamp: string): string => (timestamp ?? '').slice(0, 5);
