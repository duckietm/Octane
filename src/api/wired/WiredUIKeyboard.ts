/**
 * The keyboard window of the Wired UI (AIR KeyboardWiredUIView, key table `§_-F§`): which keys exist, their input
 * names and labels, the WASD binding with the keyboard layout preference, and how the player window lays out the
 * selected keys. Key codes are the browser's (and Flash's) keyCodes: letters 65-90, digits 48-57, Enter 13, Space 32,
 * arrows 37-40.
 */

export const WIRED_UI_KEY = {
    ENTER: 13,
    SPACE: 32,
    LEFT: 37,
    UP: 38,
    RIGHT: 39,
    DOWN: 40,
    A: 65,
    D: 68,
    Q: 81,
    S: 83,
    T: 84,
    W: 87,
    Z: 90
} as const;

/** T is reserved: it opens the chat (AIR CHAT_KEY), so it can never be a wired key. */
export const WIRED_UI_CHAT_KEY = WIRED_UI_KEY.T;

const codes = (text: string): number[] => [...text].map((character) => character.charCodeAt(0));

/** AIR `§_-F§.ROWS`, the on-screen keyboard of the editor. */
export const WIRED_UI_KEY_ROWS: readonly (readonly number[])[] = [
    codes('1234567890'),
    codes('QWERTYUIOP'),
    [...codes('ASDFGHJKL'), WIRED_UI_KEY.ENTER],
    [...codes('ZXCVBNM'), WIRED_UI_KEY.UP],
    [WIRED_UI_KEY.SPACE, WIRED_UI_KEY.LEFT, WIRED_UI_KEY.DOWN, WIRED_UI_KEY.RIGHT]
];

/** Every key of the table except T: what a keyboard window may list. */
export const WIRED_UI_SUPPORTED_KEYS: ReadonlySet<number> = new Set(WIRED_UI_KEY_ROWS.flat().filter((code) => code !== WIRED_UI_CHAT_KEY));

const ARROWS = [WIRED_UI_KEY.LEFT, WIRED_UI_KEY.UP, WIRED_UI_KEY.RIGHT, WIRED_UI_KEY.DOWN] as const;

/** W/A/S/D follow the arrows while bindWasd is on (AIR `§_-F§.arrowKey`). */
const WASD_ARROWS: ReadonlyMap<number, number> = new Map([
    [WIRED_UI_KEY.W, WIRED_UI_KEY.UP],
    [WIRED_UI_KEY.A, WIRED_UI_KEY.LEFT],
    [WIRED_UI_KEY.S, WIRED_UI_KEY.DOWN],
    [WIRED_UI_KEY.D, WIRED_UI_KEY.RIGHT]
]);

export const isWiredUIArrowKey = (code: number): boolean => (ARROWS as readonly number[]).includes(code);

export const isWiredUIWasdKey = (code: number): boolean => WASD_ARROWS.has(code);

/** The arrow a W/A/S/D key stands for, or the code itself. */
export const wiredUIArrowKey = (code: number): number => WASD_ARROWS.get(code) ?? code;

/** The W/A/S/D key that follows an arrow, or null. */
export const wiredUIWasdForArrow = (arrow: number): number | null => {
    for (const [key, value] of WASD_ARROWS) if (value === arrow) return key;

    return null;
};

/** The keyboard layout preference (AIR account preference keyboardLayout; Octane keeps it in localStorage). */
export const WIRED_UI_KEYBOARD_LAYOUT = {
    QWERTY: 0,
    AZERTY: 1,
    QWERTZ: 2
} as const;

export type WiredUIKeyboardLayout = (typeof WIRED_UI_KEYBOARD_LAYOUT)[keyof typeof WIRED_UI_KEYBOARD_LAYOUT];

export const normalizeWiredUIKeyboardLayout = (value: unknown): WiredUIKeyboardLayout => {
    const layout = Number(value);

    return layout === WIRED_UI_KEYBOARD_LAYOUT.AZERTY || layout === WIRED_UI_KEYBOARD_LAYOUT.QWERTZ ? layout : WIRED_UI_KEYBOARD_LAYOUT.QWERTY;
};

/**
 * AIR keyForLayout: AZERTY swaps W with Z and A with Q, so ZQSD sit where WASD do; QWERTY and QWERTZ (whose WASD are in
 * the same place) keep every key. The swap goes both ways, so it turns a pressed key into the key it stands for and an
 * on-screen key into the label of the key that drives it.
 */
export const wiredUIKeyForLayout = (code: number, layout: WiredUIKeyboardLayout): number => {
    if (layout !== WIRED_UI_KEYBOARD_LAYOUT.AZERTY) return code;

    switch (code) {
        case WIRED_UI_KEY.W:
            return WIRED_UI_KEY.Z;
        case WIRED_UI_KEY.Z:
            return WIRED_UI_KEY.W;
        case WIRED_UI_KEY.A:
            return WIRED_UI_KEY.Q;
        case WIRED_UI_KEY.Q:
            return WIRED_UI_KEY.A;
    }

    return code;
};

/** AIR inputName(code): `key_` and the character, the named special keys, or null (T and anything off the table). */
export const wiredUIKeyInputName = (code: number): string | null => {
    switch (code) {
        case WIRED_UI_KEY.ENTER:
            return 'key_enter';
        case WIRED_UI_KEY.SPACE:
            return 'key_space';
        case WIRED_UI_KEY.LEFT:
            return 'key_left';
        case WIRED_UI_KEY.UP:
            return 'key_up';
        case WIRED_UI_KEY.RIGHT:
            return 'key_right';
        case WIRED_UI_KEY.DOWN:
            return 'key_down';
        case WIRED_UI_CHAT_KEY:
            return null;
    }

    if ((code >= 65 && code <= 90) || (code >= 48 && code <= 57)) return `key_${String.fromCharCode(code).toLowerCase()}`;

    return null;
};

/** The label of an on-screen key: its character, or a word / arrow glyph for the special keys. */
export const wiredUIKeyLabel = (code: number, enterLabel = 'Enter', spaceLabel = 'Space'): string => {
    switch (code) {
        case WIRED_UI_KEY.ENTER:
            return enterLabel;
        case WIRED_UI_KEY.SPACE:
            return spaceLabel;
        case WIRED_UI_KEY.LEFT:
            return '\u2190';
        case WIRED_UI_KEY.UP:
            return '\u2191';
        case WIRED_UI_KEY.RIGHT:
            return '\u2192';
        case WIRED_UI_KEY.DOWN:
            return '\u2193';
    }

    return String.fromCharCode(code);
};

/** The settings of a keyboard window that decide which key a press means. */
export interface IWiredUIKeyboardSettings {
    keys: readonly number[];
    bindWasd: boolean;
}

/**
 * The on-screen key a hardware key press stands for, or null when the window does not offer it (AIR KeyboardWiredUIView
 * keyDown: numpad digits count as digits; with bindWasd the press goes through the layout preference and W/A/S/D become
 * the arrows; then the key must be one of the window's selected keys).
 */
export const resolveWiredUIKeyPress = (keyCode: number, settings: IWiredUIKeyboardSettings, layout: WiredUIKeyboardLayout): number | null => {
    let code = keyCode >= 96 && keyCode <= 105 ? keyCode - 48 : keyCode;

    if (code === WIRED_UI_CHAT_KEY) return null;

    if (settings.bindWasd) code = wiredUIArrowKey(wiredUIKeyForLayout(code, layout));

    if (code === WIRED_UI_CHAT_KEY) return null;

    return settings.keys.includes(code) && WIRED_UI_SUPPORTED_KEYS.has(code) ? code : null;
};

/** AIR keyboard window layout: digits and letters wrap after 6 keys a row. */
export const WIRED_UI_KEYS_PER_ROW = 6;

export interface IWiredUIKeyboardLayoutModel {
    digitRows: number[][];
    letterRows: number[][];
    /** The direction cluster: drawn with all four arrows when any arrow is selected; the unselected ones are off. */
    arrows: { code: number; enabled: boolean }[] | null;
    /** The W/A/S/D cluster beside the arrows while bindWasd is on: each one's arrow and whether it is enabled. */
    wasd: { code: number; arrow: number; enabled: boolean }[] | null;
    space: boolean;
    enter: boolean;
}

const chunk = (values: number[], size: number): number[][] => {
    const rows: number[][] = [];

    for (let index = 0; index < values.length; index += size) rows.push(values.slice(index, index + size));

    return rows;
};

/** What the player's keyboard window draws: only the selected keys, grouped as AIR does. */
export const buildWiredUIKeyboardModel = (settings: IWiredUIKeyboardSettings): IWiredUIKeyboardLayoutModel => {
    const selected = new Set(settings.keys.filter((code) => WIRED_UI_SUPPORTED_KEYS.has(code)));
    const table = WIRED_UI_KEY_ROWS.flat();
    const digits = table.filter((code) => code >= 48 && code <= 57 && selected.has(code));
    const letters = table.filter((code) => code >= 65 && code <= 90 && selected.has(code) && !(settings.bindWasd && isWiredUIWasdKey(code)));
    const anyArrow = ARROWS.some((code) => selected.has(code));
    // The cluster reads left, up, right, down as the keys sit: up on top, then left, down, right.
    const arrows = anyArrow
        ? [WIRED_UI_KEY.UP, WIRED_UI_KEY.LEFT, WIRED_UI_KEY.DOWN, WIRED_UI_KEY.RIGHT].map((code) => ({ code, enabled: selected.has(code) }))
        : null;
    const wasd =
        anyArrow && settings.bindWasd
            ? [WIRED_UI_KEY.W, WIRED_UI_KEY.A, WIRED_UI_KEY.S, WIRED_UI_KEY.D].map((code) => {
                  const arrow = wiredUIArrowKey(code);

                  return { code, arrow, enabled: selected.has(arrow) };
              })
            : null;

    return {
        digitRows: chunk(digits, WIRED_UI_KEYS_PER_ROW),
        letterRows: chunk(letters, WIRED_UI_KEYS_PER_ROW),
        arrows,
        wasd,
        space: selected.has(WIRED_UI_KEY.SPACE),
        enter: selected.has(WIRED_UI_KEY.ENTER)
    };
};

/**
 * The editor's toggle of one key (AIR KeyboardWiredUIEditorPreset): T never changes; with bindWasd, W/A/S/D cannot be
 * toggled (they follow the arrows), so only the arrow codes are ever stored. Returns the new key list.
 */
export const toggleWiredUIEditorKey = (keys: readonly number[], code: number, bindWasd: boolean): number[] => {
    if (code === WIRED_UI_CHAT_KEY || !WIRED_UI_SUPPORTED_KEYS.has(code)) return [...keys];
    if (bindWasd && isWiredUIWasdKey(code)) return [...keys];

    return keys.includes(code) ? keys.filter((key) => key !== code) : [...keys, code];
};

/** Whether the editor shows a key as selected: W/A/S/D with bindWasd show their arrow's state. */
export const isWiredUIEditorKeySelected = (keys: readonly number[], code: number, bindWasd: boolean): boolean =>
    bindWasd && isWiredUIWasdKey(code) ? keys.includes(wiredUIArrowKey(code)) : keys.includes(code);

/** AIR show(): T is stripped from a stored key list; with bindWasd W/A/S/D are not stored either. */
export const sanitizeWiredUIEditorKeys = (keys: readonly number[], bindWasd: boolean): number[] =>
    [...new Set(keys)].filter((code) => code !== WIRED_UI_CHAT_KEY && WIRED_UI_SUPPORTED_KEYS.has(code) && !(bindWasd && isWiredUIWasdKey(code)));

/** The repeat of a held key while repeatTrigger is on (AIR: a 10 ms timer, 500 ms before the first repeat, then every 100 ms). */
export const WIRED_UI_REPEAT_DELAY_MS = 500;
export const WIRED_UI_REPEAT_INTERVAL_MS = 100;

/** The keyboard window's see-through look (AIR blend 0.3). */
export const WIRED_UI_KEYBOARD_TRANSPARENT_OPACITY = 0.3;
