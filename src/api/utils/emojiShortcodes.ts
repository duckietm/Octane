/**
 * `:sob:` and `:)` in chat become the emoji they stand for, the way the old
 * emoji-toolkit conversion did.
 *
 * The `:shortcode:` names live in `emojiShortcodes.data.json`, built by
 * `scripts/build-emoji-shortcodes.mjs` from emojibase — the same set the picker
 * shows. The file is checked in and imported on demand the first time a room needs
 * it, so nothing lands in the initial payload; until it arrives, text passes through
 * untouched.
 *
 * The smileys are NOT taken from that data. Every emoji set spells them differently
 * (emojibase maps `:'(` to 😢 and has no `:-)` at all), so a data refresh would quietly
 * change what people type. They are frozen in `EMOTICONS` below instead, and only a
 * commit moves them.
 */

type ShortcodeMap = Record<string, string>;

/**
 * The smileys the chat accepts, and what each one sends. Keep this list explicit.
 */
const EMOTICONS: ShortcodeMap = {
    '-_-': '😑',
    ';-)': '😉',
    ';-b': '😜',
    ';-p': '😜',
    ';-P': '😜',
    ';)': '😉',
    ';b': '😜',
    ';p': '😜',
    ';P': '😜',
    ':-(': '😞',
    ':-)': '🙂',
    ':-*': '😘',
    ':-/': '😕',
    ':-\\': '😕',
    ':->': '😆',
    ':-|': '😐',
    ':-b': '😛',
    ':-D': '😄',
    ':-o': '😮',
    ':-O': '😮',
    ':-p': '😛',
    ':-P': '😛',
    ":'(": '😭',
    ':(': '😞',
    ':)': '🙂',
    ':*': '😘',
    ':/': '😕',
    ':\\': '😕',
    ':>': '😆',
    ':|': '😐',
    ':b': '😛',
    ':D': '😄',
    ':o': '😮',
    ':O': '😮',
    ':o)': '🐵',
    ':p': '😛',
    ':P': '😛',
    '(:': '🙂',
    '):': '😞',
    '</3': '💔',
    '<3': '❤️',
    '=-)': '😃',
    '=)': '😃',
    '>:-(': '😠',
    '>:(': '😠',
    '8)': '😎',
    'c:': '😄',
    'C:': '😄',
    'D:': '😧'
};

const SHORTCODE_PATTERN = /:([a-z0-9_+-]+):/gi;
const TOKEN_PATTERN = /(^|\s)(\S+)(?=\s|$)/g;

let shortcodes: Map<string, string> = null;
let emoticons: Map<string, string> = null;
let loading: Promise<void> = null;

export const registerEmojiShortcodes = (data: ShortcodeMap): void => {
    const nextShortcodes = new Map<string, string>();

    for (const [code, native] of Object.entries(data ?? {})) {
        if (native) nextShortcodes.set(code.toLowerCase(), native);
    }

    shortcodes = nextShortcodes;
    emoticons = new Map(Object.entries(EMOTICONS));
};

export const resetEmojiShortcodes = (): void => {
    shortcodes = null;
    emoticons = null;
    loading = null;
};

export const emojiShortcodesReady = (): boolean => shortcodes !== null;

export const loadEmojiShortcodes = (): Promise<void> => {
    if (shortcodes) return Promise.resolve();

    if (!loading) {
        // `?raw`, not a JSON import: bundling the JSON as a module escapes every emoji to
        // `\uD83D\uDE2D` and nearly doubles the chunk (133 kB against 73 kB).
        loading = import('./emojiShortcodes.data.json?raw')
            .then((module) => registerEmojiShortcodes(JSON.parse((module as { default: string }).default) as ShortcodeMap))
            .catch(() => {
                loading = null;
            });
    }

    return loading;
};

export const convertEmojiShortcodes = (text: string): string => {
    if (!shortcodes || !text) return text;

    let result = text.replace(SHORTCODE_PATTERN, (match, id: string) => shortcodes.get(id.toLowerCase()) ?? match);

    result = result.replace(TOKEN_PATTERN, (match, lead: string, token: string) => {
        const native = emoticons.get(token);

        return native ? `${lead}${native}` : match;
    });

    return result;
};
