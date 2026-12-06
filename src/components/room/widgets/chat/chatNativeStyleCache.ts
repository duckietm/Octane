/**
 * Computed-style reads for chat bubbles, remembered per look. Every new bubble read its name and message font with
 * getComputedStyle, and while bubbles keep moving every such read recalculated the whole page's styles: with a room full
 * of talkers that was a tenth of the main thread. A bubble's font and widths follow only from the classes and inline
 * styles from the element up to its `.bubble-container` (bubble style, chat type, width class, text size), plus the
 * page's root classes (the phone layout, themes), so those make the key and each look is read once.
 */

const LIMIT = 256;
const cache = new Map<string, unknown>();

const rootKey = (): string => `${document.documentElement.className}|${document.body?.className ?? ''}`;

// Where a bubble stands and whether it shows yet change no font or width; leaving them out keeps one key per look.
const PLACEMENT = /^\s*(left|top|right|bottom|transform|z-index|visibility|opacity)\s*:/i;
const PLACEMENT_CLASSES = new Set(['visible', 'invisible']);

const lookStyle = (style: string | null): string =>
    (style ?? '')
        .split(';')
        .filter((declaration) => declaration.trim() && !PLACEMENT.test(declaration))
        .map((declaration) => declaration.trim())
        .join(';');

const lookClasses = (element: Element): string => [...element.classList].filter((name) => !PLACEMENT_CLASSES.has(name)).join(' ');

/** The classes and inline styles from `element` up to its bubble container, and the page's root classes. */
export const chatStyleKey = (element: Element): string | null => {
    const parts: string[] = [];
    let current: Element | null = element;

    while (current) {
        parts.push(`${lookClasses(current)}#${lookStyle(current.getAttribute('style'))}`);

        if (current.classList.contains('bubble-container')) break;

        current = current.parentElement;
    }

    // Outside a bubble the key would not describe the look: never cache.
    if (!current) return null;

    parts.push(rootKey());

    return parts.join('>');
};

/** The value `read` gives for `element`, read once per look; `kind` keeps different reads of one element apart. */
export const cachedChatStyle = <T>(kind: string, element: Element, read: () => T): T => {
    const key = chatStyleKey(element);

    if (key === null) return read();

    const full = `${kind}\u0000${key}`;

    if (cache.has(full)) return cache.get(full) as T;

    const value = read();

    if (cache.size >= LIMIT) cache.clear();

    cache.set(full, value);

    return value;
};

/** For tests. */
export const clearChatStyleCache = (): void => cache.clear();
