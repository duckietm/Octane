import { RoomChatFormatter, WIRED_TEXT_COLORS } from '../utils/RoomChatFormatter';

/** A piece of a speech text; `start` is how many characters of the whole text come before it. */
export type CinematicSpeechNode =
    | { kind: 'text'; start: number; text: string }
    | { kind: 'break' }
    | { kind: 'element'; tag: CinematicSpeechTag; style: Record<string, string>; children: CinematicSpeechNode[] };

export type CinematicSpeechTag = 'strong' | 'em' | 'u' | 'span';

export interface CinematicSpeechMarkup {
    /** The text as it reads: without tags, a line break as one character. */
    text: string;
    /** The colour of an `@colour@` prefix, null for none. */
    color: string | null;
    /** The formatted pieces; null for a text without markup, which is `text` as it stands. */
    nodes: CinematicSpeechNode[] | null;
}

const TAGS: Record<string, CinematicSpeechTag> = { STRONG: 'strong', EM: 'em', U: 'u', SPAN: 'span' };

const COLOR_PREFIX = /^@([a-z]+)@ ?/;

/** CSS `border-collapse` as the name React wants. */
const styleOf = (element: HTMLElement): Record<string, string> => {
    const style: Record<string, string> = {};

    for (let index = 0; index < element.style.length; index++) {
        const property = element.style.item(index);

        style[property.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase())] = element.style.getPropertyValue(property);
    }

    return style;
};

/**
 * The text of a cinematic speech with the wired markup: [b], [i], [u], the colour tags, the [a] columns and a leading
 * `@colour@`. RoomChatFormatter, which every other wired text goes through, does the formatting; its result is read
 * into plain pieces so the card can reveal it letter by letter as React elements, without any HTML in the page. The
 * prefix takes the palette of the tags: the chat's own bright yellow or cyan cannot be read on the white card.
 */
export const parseCinematicSpeechMarkup = (source: string): CinematicSpeechMarkup => {
    const prefix = COLOR_PREFIX.exec(source);
    const color = (prefix && WIRED_TEXT_COLORS[prefix[1]]) || null;
    const template = document.createElement('template');
    let text = '';
    let formatted = false;

    template.innerHTML = RoomChatFormatter(color && prefix ? source.slice(prefix[0].length) : source, true);

    const read = (parent: Node): CinematicSpeechNode[] => {
        const nodes: CinematicSpeechNode[] = [];

        for (const child of parent.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                nodes.push({ kind: 'text', start: text.length, text: child.nodeValue ?? '' });
                text += child.nodeValue ?? '';
            } else if (child.nodeName === 'BR') {
                nodes.push({ kind: 'break' });
                text += '\n';
            } else if (TAGS[child.nodeName]) {
                formatted = true;
                nodes.push({ kind: 'element', tag: TAGS[child.nodeName], style: styleOf(child as HTMLElement), children: read(child) });
            }
        }

        return nodes;
    };

    const nodes = read(template.content);

    return { text, color, nodes: formatted ? nodes : null };
};
