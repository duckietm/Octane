import { WIRED_TEXT_COLORS } from '../utils/RoomChatFormatter';

/** A text after an editor action, with the selection the field takes on. */
export interface WiredEditorEdit {
    text: string;
    selectionStart: number;
    selectionEnd: number;
}

/** Says whether a text may be kept: within the field's length and line limits. */
export type WiredEditorFits = (text: string) => boolean;

/** The palette of the message editor, in the order the official editor shows it. */
export const WIRED_EDITOR_COLORS: ReadonlyArray<{ tag: string; color: string; fallback: string }> = [
    { tag: 'red', color: WIRED_TEXT_COLORS.red, fallback: 'Red' },
    { tag: 'orange', color: WIRED_TEXT_COLORS.orange, fallback: 'Orange' },
    { tag: 'yellow', color: WIRED_TEXT_COLORS.yellow, fallback: 'Yellow' },
    { tag: 'green', color: WIRED_TEXT_COLORS.green, fallback: 'Green' },
    { tag: 'cyan', color: WIRED_TEXT_COLORS.cyan, fallback: 'Cyan' },
    { tag: 'blue', color: WIRED_TEXT_COLORS.blue, fallback: 'Blue' },
    { tag: 'purple', color: WIRED_TEXT_COLORS.purple, fallback: 'Purple' },
    { tag: 'pink', color: WIRED_TEXT_COLORS.pink, fallback: 'Pink' }
];

/** The marker the Align button inserts. */
export const WIRED_EDITOR_ALIGN_MARKER = '[a]';

const orderSelection = (text: string, start: number, end: number): [number, number] => {
    const from = Math.max(0, Math.min(start, end, text.length));
    const to = Math.max(from, Math.min(Math.max(start, end), text.length));

    return [from, to];
};

/**
 * Wraps the selection in `[tag]...[/tag]` and keeps the same words selected; without a selection the caret ends up
 * between the two tags. Null when the result would not fit, so the text stays as it was.
 */
export const wrapWiredSelection = (text: string, start: number, end: number, tag: string, fits: WiredEditorFits = () => true): WiredEditorEdit | null => {
    const [from, to] = orderSelection(text, start, end);
    const open = `[${tag}]`;
    const next = `${text.slice(0, from)}${open}${text.slice(from, to)}[/${tag}]${text.slice(to)}`;

    if (!fits(next)) return null;

    return { text: next, selectionStart: from + open.length, selectionEnd: to + open.length };
};

/** Puts a text (the align marker, a placeholder) in place of the selection, the caret after it. Null when it would not fit. */
export const insertWiredText = (text: string, start: number, end: number, insert: string, fits: WiredEditorFits = () => true): WiredEditorEdit | null => {
    const [from, to] = orderSelection(text, start, end);
    const next = `${text.slice(0, from)}${insert}${text.slice(to)}`;

    if (!fits(next)) return null;

    return { text: next, selectionStart: from + insert.length, selectionEnd: from + insert.length };
};
