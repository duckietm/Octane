import { convertEmojiShortcodes } from './emojiShortcodes';

/** AIR ChatMarkup's colours on a bubble with dark text. Wired texts (`[red]...[/red]`) use the same ones. */
export const WIRED_TEXT_COLORS: Record<string, string> = {
    red: '#8b1919',
    orange: '#9c3b00',
    yellow: '#6f5b00',
    green: '#008000',
    cyan: '#007f7f',
    blue: '#004c99',
    purple: '#4c004c',
    pink: '#9c145b'
};

/** AIR ChatMarkup's colours on a bubble with white text. */
export const LIGHT_TEXT_COLORS: Record<string, string> = {
    red: '#ff8585',
    orange: '#ff9b55',
    yellow: '#ffe066',
    green: '#66d36a',
    cyan: '#4fdada',
    blue: '#6baeff',
    purple: '#c19aff',
    pink: '#ff85bf'
};

/** The short names, and the two colours AIR does not have. */
const COLOR_ALIASES: Record<string, string> = {
    r: 'red',
    b: 'blue',
    g: 'green',
    y: 'yellow',
    w: 'white',
    o: 'orange',
    c: 'cyan',
    br: 'brown',
    pr: 'purple',
    pk: 'pink'
};
const EXTRA_COLORS = new Set(['white', 'brown']);

/** A colour tag counts only at the very start of a line; one space behind it is dropped, as in AIR. */
const CHAT_COLOR_TAG = /^@([a-zA-Z]+)@ ?/;

const resolveChatColor = (tag: string, lightText: boolean): string | null => {
    const name = Object.hasOwn(COLOR_ALIASES, tag) ? COLOR_ALIASES[tag] : tag;
    const palette = lightText ? LIGHT_TEXT_COLORS : WIRED_TEXT_COLORS;

    if (Object.hasOwn(palette, name)) return palette[name];

    return EXTRA_COLORS.has(name) ? name : null;
};

/** `@red@ text`: the rest of the line in that colour. Two mentions (`@Bob hi @Ann`) or an unknown name stay as typed. */
const applyChatColor = (content: string, lightText: boolean): string => {
    const tag = CHAT_COLOR_TAG.exec(content);
    const color = tag && resolveChatColor(tag[1], lightText);

    return tag && color ? `<span style="color: ${color}">${content.slice(tag[0].length)}</span>` : content;
};

const encodeHTML = (str: string) => {
    return str.replace(/&#\d+;|[\u00A0-\u9999<>&]/gu, (match) => (match.length > 1 ? match : `&#${match.codePointAt(0)};`));
};

const formatTag = (content: string, tag: string, replacement: (value: string) => string) => {
    const pattern = new RegExp(`\\[${tag}\\]([\\s\\S]*?)\\[\\/${tag}\\]`, 'gi');
    let previous = '';
    let next = content;
    let guard = 0;

    while (previous !== next && guard < 20) {
        previous = next;
        next = next.replace(pattern, (_match, value) => replacement(value));
        guard++;
    }

    return next;
};

/** The align marker of a wired text: what follows the nth marker of a line starts at the same place on every line. */
const ALIGN_MARKER = /\[a\]/i;
const ALIGN_MARKERS = /\[a\]/gi;
const LINE_BREAK = /\r\n|\r|\n/;

const applyWiredTextMarkup = (content: string, lightText: boolean) => {
    const colorStyles = lightText ? LIGHT_TEXT_COLORS : WIRED_TEXT_COLORS;

    let result = content;

    result = formatTag(result, 'b', (value) => `<strong>${value}</strong>`);
    result = formatTag(result, 'i', (value) => `<em>${value}</em>`);
    result = formatTag(result, 'u', (value) => `<u>${value}</u>`);

    Object.entries(colorStyles).forEach(([tag, color]) => {
        result = formatTag(result, tag, (value) => `<span style="color:${color}">${value}</span>`);
    });

    return result;
};

const FONT_NAMED_COLORS = new Set([
    'red',
    'green',
    'blue',
    'yellow',
    'white',
    'black',
    'orange',
    'cyan',
    'brown',
    'purple',
    'pink',
    'magenta',
    'violet',
    'gray',
    'grey',
    'lime',
    'teal',
    'gold',
    'silver',
    'navy',
    'maroon',
    'olive',
    'indigo'
]);

export const sanitizeFontColor = (raw: string | null | undefined): string | null => {
    if (!raw) return null;
    if (raw.length > 20) return null;

    const value = raw.trim().toLowerCase();

    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(value)) return value;
    if (FONT_NAMED_COLORS.has(value)) return value;

    return null;
};

export type FontSegment = { color: string | null; text: string };

const FONT_COLOR_ATTR = /color\s*=\s*(?:"([^"]{1,32})"|'([^']{1,32})'|([^\s"'>]{1,32}))/i;

export const parseFontSegments = (input: string): FontSegment[] => {
    if (!input) return [];

    const pattern = /<font\b([^>]{0,200}?)>([\s\S]{0,200}?)<\/font>/gi;
    const segments: FontSegment[] = [];

    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(input)) !== null) {
        if (match.index > lastIndex) {
            segments.push({ color: null, text: input.slice(lastIndex, match.index) });
        }

        const colorMatch = FONT_COLOR_ATTR.exec(match[1] || '');
        const rawColor = colorMatch ? colorMatch[1] || colorMatch[2] || colorMatch[3] : null;
        const color = sanitizeFontColor(rawColor);

        segments.push({ color, text: match[2] });
        lastIndex = pattern.lastIndex;
    }

    if (lastIndex < input.length) {
        segments.push({ color: null, text: input.slice(lastIndex) });
    }

    return segments;
};

const applyFontMarkup = (content: string) => {
    const fontPattern = /&#60;font\b([^&]{0,200}?)&#62;([\s\S]{0,4000}?)&#60;\/font&#62;/gi;
    const colorAttr = /color\s*=\s*(?:"([^"]{1,32})"|'([^']{1,32})'|([^\s"'>]{1,32}))/i;

    let previous = '';
    let next = content;
    let guard = 0;

    while (previous !== next && guard < 20) {
        previous = next;
        next = next.replace(fontPattern, (_match, attrs: string, inner: string) => {
            const colorMatch = colorAttr.exec(attrs || '');
            const rawColor = colorMatch ? colorMatch[1] || colorMatch[2] || colorMatch[3] : null;
            const color = sanitizeFontColor(rawColor);

            if (!color) return inner;

            return `<span style="color:${color}">${inner}</span>`;
        });
        guard++;
    }

    return next;
};

const ALIGN_BLOCK = 'display:inline-table;border-collapse:collapse;vertical-align:top';
const ALIGN_CELL = 'display:table-cell;white-space:pre-wrap;padding:0';

/**
 * A text with align markers. Lines that carry a marker and follow each other form columns: each is cut at its markers
 * and the pieces line up below one another. The markup is applied per piece, so a tag never crosses a column.
 */
const formatAlignedLines = (content: string, lightText: boolean) => {
    const lines = content.split(LINE_BREAK);
    const parts: string[] = [];
    let rows: string[] = [];

    const closeBlock = () => {
        if (!rows.length) return;

        parts.push(`<span style="${ALIGN_BLOCK}">${rows.join('')}</span>`);
        rows = [];
    };

    for (const line of lines) {
        if (!ALIGN_MARKER.test(line)) {
            closeBlock();
            parts.push(applyWiredTextMarkup(line, lightText));
            continue;
        }

        const cells = line.split(ALIGN_MARKERS).map((cell) => `<span style="${ALIGN_CELL}">${applyWiredTextMarkup(cell, lightText)}</span>`);

        rows.push(`<span style="display:table-row">${cells.join('')}</span>`);
    }

    closeBlock();

    // A block is a line of its own already: a break after it would leave an empty line.
    return parts.reduce((html, part, index) => {
        if (!index) return part;

        return `${html}<br />${part}`;
    }, '');
};

/**
 * A chat text as HTML. `wiredMarkup` turns on the bracket tags of wired texts (`[b]`, `[red]`, `[a]`): only for a
 * notification bubble or a wired text, never for what a player typed. `lightText`: the bubble's text is white, so
 * the colours are the light ones.
 */
export const RoomChatFormatter = (content: string, wiredMarkup = false, lightText = false) => {
    content = convertEmojiShortcodes(content);
    content = encodeHTML(content);
    content = applyFontMarkup(content);
    if (wiredMarkup) {
        if (ALIGN_MARKER.test(content)) return formatAlignedLines(content, lightText);

        content = applyWiredTextMarkup(content, lightText);
    }

    return applyChatColor(content, lightText).replace(/\r\n|\r|\n/g, '<br />');
};
