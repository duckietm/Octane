import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import defaults from '../../api/configuration/configurationDefaults.json';
import type { ChatStyleConfigEntry } from '../../api/room/widgets/ResolveChatStyleIds';
import { ResolveChatStyleIds } from '../../api/room/widgets/ResolveChatStyleIds';

const css = readFileSync(resolve(__dirname, 'Chats.css'), 'utf8').replace(/\r\n/g, '\n');
const art = (name: string) => existsSync(resolve(__dirname, '../../assets/images/chat/chatbubbles', name));

// The official styles added with client build 135: WIRED Link Speaker, gold bar, recycled, paint splatter.
describe('chat bubble styles 253, 1028, 10000 and 10001', () => {
    it.each([253, 1028, 10000, 10001])('style %i has its bubble rule and its art', (styleId) => {
        // The quotes around the url are the CSS formatter's to choose, so the rule is matched without them.
        expect(css).toMatch(
            new RegExp(`&\\.bubble-${styleId} \\{\\n\\s+border-image-source: url\\(["']@/assets/images/chat/chatbubbles/bubble_${styleId}\\.png["']\\);`)
        );
        expect(art(`bubble_${styleId}.png`)).toBe(true);
    });

    it('the three with a pointer ship it, the speaker ships its icon', () => {
        for (const styleId of [1028, 10000, 10001]) expect(art(`bubble_${styleId}_pointer.png`)).toBe(true);

        expect(art('bubble_253_extra.png')).toBe(true);
    });

    it('offers gold bar, recycled and paint splatter only to accounts that own them', () => {
        const styles = (defaults as Record<string, unknown>)['chat.styles'] as ChatStyleConfigEntry[];
        const access = { hasSecurity: () => false, canUseSystemStyles: false, disabledStyleIds: [], isClubMember: false, isAmbassador: false };

        for (const styleId of [1028, 10000, 10001]) expect(styles.find((style) => style.styleId === styleId)?.isPurchasable).toBe(true);

        expect(ResolveChatStyleIds(styles, { ...access, ownedPurchasableStyleIds: [] })).not.toContain(10001);
        expect(ResolveChatStyleIds(styles, { ...access, ownedPurchasableStyleIds: [10001] })).toContain(10001);
        // The speaker is a system notice: never in the picker.
        expect(styles.some((style) => style.styleId === 253)).toBe(false);
    });
});

const NFT_STYLES = [
    1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1021, 1022, 1023, 1024, 1025, 1026, 1027
];

describe('the official NFT chat styles', () => {
    it.each(NFT_STYLES)('style %i has its bubble rule and its art', (styleId) => {
        const picture = `url\\(["']@/assets/images/chat/chatbubbles/bubble_${styleId}\\.png["']\\);`;

        expect(css).toMatch(new RegExp(`\\n {8}&\\.bubble-${styleId} \\{\\n\\s+border-image-source: ${picture}`));
        expect(art(`bubble_${styleId}.png`)).toBe(true);
        expect(art(`bubble_${styleId}_pointer.png`)).toBe(true);
    });

    it('offers them only to accounts that own them', () => {
        const styles = (defaults as Record<string, unknown>)['chat.styles'] as ChatStyleConfigEntry[];
        const access = { hasSecurity: () => false, canUseSystemStyles: false, disabledStyleIds: [], isClubMember: true, isAmbassador: false };
        const free = ResolveChatStyleIds(styles, { ...access, ownedPurchasableStyleIds: [] });

        expect(free.filter((styleId) => NFT_STYLES.includes(styleId))).toEqual([]);
        expect(ResolveChatStyleIds(styles, { ...access, ownedPurchasableStyleIds: [1025] })).toContain(1025);
    });
});

const NOTICE_STYLES = [200, 201, 202, 210, 211, 212, 220, 221, 222, 223, 224, 225, 226, 227, 228, 229, 250, 251, 252];

describe("the bubbles drawn with AIR's own pictures", () => {
    it('has every picture the stylesheet names', () => {
        const named = [...css.matchAll(/chatbubbles\/(bubble_[^"')]+)/g)].map((match) => match[1]);

        expect(named.length).toBeGreaterThan(100);
        expect(named.filter((name) => !art(name))).toEqual([]);
    });

    it.each(NOTICE_STYLES)('notice %i is drawn with a picture and an icon', (styleId) => {
        expect(css).toMatch(
            new RegExp(
                `&\\.bubble-${styleId} \\{\\n\\s+border-image-source: url\\([^)]+/bubble_\\d+\\.png["']\\);\\n\\s+&::before \\{\\n\\s+background-image: url\\([^)]+/bubble_\\d+_icon\\.png`
            )
        );
    });
});
