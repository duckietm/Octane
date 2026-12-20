import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { convertEmojiShortcodes, emojiShortcodesReady, loadEmojiShortcodes, registerEmojiShortcodes, resetEmojiShortcodes } from './emojiShortcodes';

vi.mock('./emojiShortcodes.data.json?raw', () => ({
    default: JSON.stringify({ joy: '😂' })
}));

const sample: Record<string, string> = {
    sob: '😭',
    cry: '😢',
    smiley: '😃',
    slightly_smiling_face: '🙂',
    confused: '😕',
    '+1': '👍',
    laughing: '😆',
    satisfied: '😆'
};

describe('convertEmojiShortcodes', () => {
    afterEach(() => resetEmojiShortcodes());

    it('leaves text alone until the emoji data is registered', () => {
        expect(emojiShortcodesReady()).toBe(false);
        expect(convertEmojiShortcodes('hi :sob:')).toBe('hi :sob:');
    });

    it('turns shortcodes, aliases and smileys into emoji', () => {
        registerEmojiShortcodes(sample);

        expect(convertEmojiShortcodes('so sad :sob: :SOB:')).toBe('so sad 😭 😭');
        expect(convertEmojiShortcodes(':+1: :satisfied:')).toBe('👍 😆');
        expect(convertEmojiShortcodes(':) hello =)')).toBe('🙂 hello 😃');
        expect(convertEmojiShortcodes("nooo :'(")).toBe('nooo 😭');
    });

    it('keeps unknown codes, times and urls as typed', () => {
        registerEmojiShortcodes(sample);

        expect(convertEmojiShortcodes('see you at 10:30:00 :nope:')).toBe('see you at 10:30:00 :nope:');
        expect(convertEmojiShortcodes('look http://hotel.test/:/path')).toBe('look http://hotel.test/:/path');
        expect(convertEmojiShortcodes('why:/')).toBe('why:/');
    });

    it('loads the shortcode data on demand once', async () => {
        await loadEmojiShortcodes();
        await loadEmojiShortcodes();

        expect(emojiShortcodesReady()).toBe(true);
        expect(convertEmojiShortcodes(':joy:')).toBe('😂');
    });

    // The smileys do not come from the emoji data: a set that renames them must not change
    // what a room sends. These are the ones the client has always accepted.
    it('keeps the smileys the chat has always accepted', () => {
        registerEmojiShortcodes({});

        expect(convertEmojiShortcodes(':-) :-D ;-) =) (: ): :o :p C:')).toBe('🙂 😄 😉 😃 🙂 😞 😮 😛 😄');
        expect(convertEmojiShortcodes('<3 </3 8) -_- D:')).toBe('❤️ 💔 😎 😑 😧');
    });
});

// The generated map is append-only on purpose: emojibase renames entries between releases
// and the chat must keep sending what it sent before. These names come from the set the
// client shipped with and emojibase does not carry them.
describe('emojiShortcodes.data.json', () => {
    // Read from disk, not imported: the mock above stands in for this module everywhere else.
    const data = JSON.parse(readFileSync(resolve(__dirname, 'emojiShortcodes.data.json'), 'utf8')) as Record<string, string>;

    it('still carries the legacy names emojibase dropped', () => {
        for (const code of ['facepunch', 'hankey', 'crossed_fingers', 'rolling_on_the_floor_laughing', 'satisfied', 'the_horns']) {
            expect(data[code], code).toBeTruthy();
        }
    });

    it('maps every code to a single emoji string', () => {
        const codes = Object.keys(data);

        expect(codes.length).toBeGreaterThan(3000);

        for (const code of codes) {
            expect(code, code).toBe(code.toLowerCase());
            expect(typeof data[code], code).toBe('string');
        }
    });
});
