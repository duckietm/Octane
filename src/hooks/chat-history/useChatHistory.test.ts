import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The room divider of the chat history took any room info (a room-link furni, a cancelled door) once its marker stayed
// on after a return to the same room, and filed the next chat under that room.
describe('chat history room divider', () => {
    const source = readFileSync(join(process.cwd(), 'src/hooks/chat-history/useChatHistory.ts'), 'utf8');

    it('only takes the entry of the room the player is in', () => {
        expect(source).toContain('if (!parser.roomEnter || parser.data.roomId !== GetRoomSession()?.roomId) return;');
    });

    it('uses the marker up when the player is back in the same room', () => {
        expect(source).toMatch(/roomHistory\[roomHistory\.length - 1\]\.id === parser\.data\.roomId\) \{[^}]*setNeedsRoomInsert\(false\);\s*return;/s);
    });
});
