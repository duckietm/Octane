import { describe, expect, it } from 'vitest';
import { addRoomToHistory, ROOM_HISTORY_KEY, ROOM_HISTORY_MAX, sanitizeRoomHistory } from './RoomHistory';

describe('room history', () => {
    it('keeps the last rooms in the order they were visited, each once', () => {
        let history = sanitizeRoomHistory(null);

        for (let roomId = 1; roomId <= ROOM_HISTORY_MAX + 2; roomId++) history = addRoomToHistory(history, roomId, `Room ${roomId}`);

        expect(history.map((room) => room.roomId)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
        expect(addRoomToHistory(history, 5, 'Again')).toBe(history);
        expect(addRoomToHistory(history, 0, 'Nowhere')).toBe(history);
    });

    it('drops what is not a room entry', () => {
        expect(sanitizeRoomHistory({ roomId: 1 })).toEqual([]);
        expect(sanitizeRoomHistory([{ roomId: 1, roomName: 'a'.repeat(100) }, { roomId: -1, roomName: 'x' }, null])).toEqual([
            { roomId: 1, roomName: 'a'.repeat(80) }
        ]);
    });

    it('is stored per account and removed at logout', async () => {
        const { readFileSync } = await import('node:fs');
        const view = readFileSync('src/components/room/widgets/room-tools/RoomToolsWidgetView.tsx', 'utf8');
        const chatHistory = readFileSync('src/hooks/chat-history/useChatHistory.ts', 'utf8');

        expect(view).toContain('useAccountLocalStorage<RoomHistoryEntry[]>(ROOM_HISTORY_KEY, [])');
        expect(view).not.toContain('window.localStorage');
        expect(chatHistory).toMatch(/CHAT_HISTORY_STORAGE_KEYS = \[[^\]]*ROOM_HISTORY_KEY\]/);
        expect(ROOM_HISTORY_KEY).toBe('nitro.room.history');
    });
});
