import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = (file: string) => readFileSync(resolve(__dirname, file), 'utf8');

// The server refuses an empty (after trim) or over-long moderation message and drops the whole action without a word,
// while the window has already closed.
describe('mod tools message limits', () => {
    it.each(['views/SendMessageView.tsx', 'views/ModActionView.tsx', 'views/RoomToolView.tsx'])('%s caps the message field', (file) => {
        const text = source(file);
        const input = text.slice(text.indexOf('<Native0Input'), text.indexOf('/>', text.indexOf('<Native0Input')));

        expect(input).toContain('maxLength={MOD_TOOL_MESSAGE_MAX_LENGTH}');
    });

    it.each(['handheld/HandheldModSanctionViews.tsx', 'handheld/HandheldModRoomToolView.tsx'])('%s caps every phone message field', (file) => {
        const text = source(file);

        expect(text.split('<textarea').length - 1).toBe(text.split('maxLength={MOD_TOOL_MESSAGE_MAX_LENGTH}').length - 1);
    });

    it.each(['views/SendMessageView.tsx', 'views/RoomToolView.tsx'])('%s treats a message of spaces as none', (file) => {
        expect(source(file)).toContain('isBlankModMessage(message)');
    });

    it('the native field passes the limit on', () => {
        expect(source('native/NativeWindow0.tsx')).toContain('maxLength={maxLength}');
    });
});
