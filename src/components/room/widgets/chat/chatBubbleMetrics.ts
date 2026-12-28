export interface BubbleVisualOffsets {
    top: number;
    bottom: number;
}

const EMPTY_OFFSETS: BubbleVisualOffsets = { top: 0, bottom: 0 };

const parseLengths = (value: string): number[] =>
    (value || '')
        .trim()
        .split(/\s+/)
        .filter((token) => token.length > 0)
        // A unitless outset is a multiple of `border-width`, which is 0 on every bubble, so it never paints outside the box.
        .map((token) => (token.endsWith('px') ? parseFloat(token) || 0 : 0));

export const getBorderImageOutsetEdges = (value: string): BubbleVisualOffsets => {
    const lengths = parseLengths(value);

    if (!lengths.length) return EMPTY_OFFSETS;

    return { top: lengths[0], bottom: lengths.length >= 3 ? lengths[2] : lengths[0] };
};

export const measureBubbleVisualOffsets = (element: HTMLElement): BubbleVisualOffsets => {
    if (!element) return EMPTY_OFFSETS;

    const bubble = element.querySelector<HTMLElement>('.chat-bubble') || element;
    const view = element.ownerDocument?.defaultView;

    let { top, bottom } = view ? getBorderImageOutsetEdges(view.getComputedStyle(bubble).borderImageOutset) : EMPTY_OFFSETS;

    const pointer = element.querySelector<HTMLElement>('.pointer');

    if (pointer) {
        const elementRect = element.getBoundingClientRect();
        const pointerRect = pointer.getBoundingClientRect();

        top = Math.max(top, elementRect.top - pointerRect.top);
        bottom = Math.max(bottom, pointerRect.bottom - elementRect.bottom);
    }

    return { top: Math.max(0, top), bottom: Math.max(0, bottom) };
};

/** AIR's staff bubble: its star has one picture for a single line of text and another for more. */
export const STAFF_CHAT_STYLE = 23;

/** Marks a bubble whose text takes more than one line (`data-multiline`), for the art that depends on it. */
export const markMultiline = (element: HTMLElement): void => {
    const content = element.querySelector<HTMLElement>('.chat-content');
    const view = element.ownerDocument?.defaultView;

    if (!content || !view) return;

    const style = view.getComputedStyle(content);
    const textHeight = content.clientHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0);

    element.toggleAttribute('data-multiline', textHeight > (parseFloat(style.fontSize) || 12) * 1.9);
};
