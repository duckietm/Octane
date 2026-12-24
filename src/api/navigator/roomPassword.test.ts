import { describe, expect, it } from 'vitest';
import { canSaveRoomPassword, ROOM_PASSWORD_MAX_LENGTH } from './roomPassword';

describe('room password', () => {
    it('is saved only when both fields match and the emulator takes its length', () => {
        expect(canSaveRoomPassword('secret', 'secret')).toBe(true);
        expect(canSaveRoomPassword('secret', 'secreT')).toBe(false);
        expect(canSaveRoomPassword('', '')).toBe(false);
        expect(canSaveRoomPassword('x'.repeat(ROOM_PASSWORD_MAX_LENGTH), 'x'.repeat(ROOM_PASSWORD_MAX_LENGTH))).toBe(true);
        // One over was refused silently, and every later change in the window carried it along.
        expect(canSaveRoomPassword('x'.repeat(31), 'x'.repeat(31))).toBe(false);
    });
});
