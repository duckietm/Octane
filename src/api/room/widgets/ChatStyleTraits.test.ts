import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isAnonymousChatStyle, isSystemChatStyle, LIGHT_TEXT_CHAT_STYLES } from './ChatStyleTraits';

/** White, or a colour as bright as that: the yellow and cream texts on the dark NFT bubbles. */
const isLight = (hex: string): boolean => Number.parseInt(hex.length === 3 ? hex[0].repeat(2) : hex.slice(0, 2), 16) > 0xe0;

/** The bubble styles whose `.chat-content` is light in the stylesheet. */
const lightStylesInCss = (): number[] => {
    const css = readFileSync(join(process.cwd(), 'src/css/chat/Chats.css'), 'utf8');
    const styles: number[] = [];

    for (const match of css.matchAll(/\.chat-content \{[^}]*?\n\s*color: #([0-9a-f]+);/g)) {
        if (!isLight(match[1])) continue;

        const before = css.slice(0, match.index);
        const block = before.slice(before.lastIndexOf('\n        &.bubble-') + 1);
        const previous = before.slice(0, before.length - block.length);
        const shared = /&\.bubble-(\d+),\n$/.exec(previous);
        const own = /^\s*&\.bubble-(\d+)/.exec(block);

        if (shared) styles.push(Number(shared[1]));
        if (own) styles.push(Number(own[1]));
    }

    return styles;
};

describe('chat style traits', () => {
    it('lists exactly the styles the stylesheet draws with light text', () => {
        expect([...LIGHT_TEXT_CHAT_STYLES].sort((a, b) => a - b)).toEqual(lightStylesInCss().sort((a, b) => a - b));
    });

    it('knows the styles without a speaker and those without a maximum height', () => {
        expect([1, 34, 220].every(isAnonymousChatStyle)).toBe(true);
        expect([0, 2, 23].some(isAnonymousChatStyle)).toBe(false);
        expect([1, 2, 31, 133, 253].every(isSystemChatStyle)).toBe(true);
        expect([0, 23, 37, 1005].some(isSystemChatStyle)).toBe(false);
    });
});
