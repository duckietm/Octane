/** A room the player visited, as the room tools' history lists it (back / forward / list). */
export interface RoomHistoryEntry {
    roomId: number;
    roomName: string;
}

/** Stored per account (useAccountLocalStorage), and removed at logout with the chat history. */
export const ROOM_HISTORY_KEY = 'nitro.room.history';
export const ROOM_HISTORY_MAX = 10;
const ROOM_NAME_MAX = 80;

/** The stored history as entries, whatever an older client or a hand edit left there. */
export const sanitizeRoomHistory = (stored: unknown): RoomHistoryEntry[] => {
    if (!Array.isArray(stored)) return [];

    return stored
        .filter((entry) => entry && Number.isInteger(entry.roomId) && entry.roomId > 0 && typeof entry.roomName === 'string')
        .slice(-ROOM_HISTORY_MAX)
        .map((entry) => ({ roomId: entry.roomId, roomName: entry.roomName.slice(0, ROOM_NAME_MAX) }));
};

/** The history with `roomId` added at the end, the oldest room dropped past the maximum; unchanged when it is listed. */
export const addRoomToHistory = (history: RoomHistoryEntry[], roomId: number, roomName: string): RoomHistoryEntry[] => {
    if (!Number.isInteger(roomId) || roomId <= 0 || history.some((room) => room.roomId === roomId)) return history;

    return [...history, { roomId, roomName: (roomName || '').slice(0, ROOM_NAME_MAX) }].slice(-ROOM_HISTORY_MAX);
};
