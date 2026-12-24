/* @vitest-environment jsdom */
import { StringDataType } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import { FurniCategory } from './FurniCategory';
import type { FurnitureItem } from './FurnitureItem';
import { getAllItemIds, getGroupItemKey, getTradeItemKey, stacksWithGroup } from './FurnitureUtilities';
import { type GroupItem, getDiscSongTitle } from './GroupItem';

class FakeStringData extends StringDataType {
    constructor(private readonly values: string[]) {
        super();
    }

    public getValue(index: number): string {
        return this.values[index] || '';
    }

    public getLegacyString(): string {
        return this.values[0] ?? '';
    }
}

const makeGroup = (overrides: {
    type: number;
    category: number;
    stuffData: unknown;
    isGroupable: boolean;
    isWallItem?: boolean;
    lastItemId?: number;
}): GroupItem =>
    ({
        type: overrides.type,
        category: overrides.category,
        stuffData: overrides.stuffData,
        isGroupable: overrides.isGroupable,
        isWallItem: overrides.isWallItem ?? false,
        getLastItem: () => (overrides.lastItemId == null ? null : { id: overrides.lastItemId })
    }) as unknown as GroupItem;

const guildData = (guildId: string) => new FakeStringData(['0', guildId, 'badge', 'ffffff', '000000']);

describe('getGroupItemKey', () => {
    it('gives guild furni of the same type but different guilds distinct keys', () => {
        const a = makeGroup({ type: 5426, category: FurniCategory.GUILD_FURNI, stuffData: guildData('11'), isGroupable: true });
        const b = makeGroup({ type: 5426, category: FurniCategory.GUILD_FURNI, stuffData: guildData('22'), isGroupable: true });

        expect(getGroupItemKey(a)).not.toBe(getGroupItemKey(b));
        expect(getGroupItemKey(a)).toContain('5426:0:0');
        expect(getGroupItemKey(b)).toContain('5426:0:0');
    });

    it('keeps the key stable for the same guild furni group', () => {
        const a = makeGroup({ type: 5426, category: FurniCategory.GUILD_FURNI, stuffData: guildData('11'), isGroupable: true });
        const b = makeGroup({ type: 5426, category: FurniCategory.GUILD_FURNI, stuffData: guildData('11'), isGroupable: true });

        expect(getGroupItemKey(a)).toBe(getGroupItemKey(b));
    });

    it('leaves ordinary groupable furni on the plain type:wall:legacy key', () => {
        const group = makeGroup({ type: 5426, category: FurniCategory.DEFAULT, stuffData: new FakeStringData(['0']), isGroupable: true });

        expect(getGroupItemKey(group)).toBe('5426:0:0');
    });

    it('appends the item id for non-groupable furni', () => {
        const group = makeGroup({ type: 5426, category: FurniCategory.DEFAULT, stuffData: new FakeStringData(['0']), isGroupable: false, lastItemId: 77 });

        expect(getGroupItemKey(group)).toBe('5426:0:0:77');
    });

    it('applies both the guild discriminator and the item id for non-groupable guild furni', () => {
        const a = makeGroup({ type: 5426, category: FurniCategory.GUILD_FURNI, stuffData: guildData('11'), isGroupable: false, lastItemId: 1 });
        const b = makeGroup({ type: 5426, category: FurniCategory.GUILD_FURNI, stuffData: guildData('11'), isGroupable: false, lastItemId: 2 });

        expect(getGroupItemKey(a)).not.toBe(getGroupItemKey(b));
        expect(getGroupItemKey(a)).toContain(',11,');
    });
});

const furni = (category: number, stuffData: unknown, overrides: object = {}): FurnitureItem =>
    ({ id: 1, type: 5, isWallItem: false, isGroupable: true, category, stuffData, ...overrides }) as unknown as FurnitureItem;

describe('stacksWithGroup', () => {
    it('stacks a poster only with the same poster', () => {
        const poster = (id: string) => furni(FurniCategory.POSTER, new FakeStringData([id]), { isWallItem: true });

        expect(stacksWithGroup(poster('12'), poster('12'))).toBe(true);
        expect(stacksWithGroup(poster('12'), poster('13'))).toBe(false);
    });

    it('stacks seeds of one rarity, also when they do not stack by themselves', () => {
        const seed = (rarityLevel: number) => furni(FurniCategory.MONSTERPLANT_SEED, { rarityLevel }, { isGroupable: false });

        expect(stacksWithGroup(seed(3), seed(3))).toBe(true);
        expect(stacksWithGroup(seed(3), seed(4))).toBe(false);
    });

    it('stacks only empty chests without a name', () => {
        const chest = (contentsCount: number, chestName: string) => furni(FurniCategory.FURNI_CHEST, { contentsCount, chestName });

        expect(stacksWithGroup(chest(0, ''), chest(0, ''))).toBe(true);
        expect(stacksWithGroup(chest(0, ''), chest(2, ''))).toBe(false);
        expect(stacksWithGroup(chest(0, 'Loot'), chest(0, ''))).toBe(false);
    });
});

describe('getTradeItemKey', () => {
    it('keeps posters, groups and filled chests apart, and photos one by one', () => {
        const poster = (id: string) => getTradeItemKey(furni(FurniCategory.POSTER, new FakeStringData([id])));
        const guild = (id: string) => getTradeItemKey(furni(FurniCategory.GUILD_FURNI, guildData(id)));
        const chest = (id: number, contentsCount: number) => getTradeItemKey(furni(FurniCategory.COINS_CHEST, { contentsCount, chestName: '' }, { id }));

        expect(poster('12')).not.toBe(poster('13'));
        expect(guild('11')).not.toBe(guild('22'));
        expect(guild('11')).toBe(guild('11'));
        expect(chest(1, 0)).toBe(chest(2, 0));
        expect(chest(1, 5)).not.toBe(chest(2, 5));
        expect(getTradeItemKey(furni(1, null, { id: 9 }), true)).toBe('itemid9');
    });
});

describe('getAllItemIds', () => {
    it('lists every post-it of a stack', () => {
        expect(getAllItemIds([{ category: FurniCategory.POST_IT, items: [{ id: 4 }, { id: 5 }] } as unknown as GroupItem])).toEqual([4, 5]);
    });
});

describe('getDiscSongTitle', () => {
    it('reads the title from the data of a music disc', () => {
        expect(getDiscSongTitle('Test1\n1\n2\n2020\n120\nTest Song\n42')).toBe('Test Song');
        expect(getDiscSongTitle('')).toBe('');
        expect(getDiscSongTitle(undefined)).toBe('');
    });
});
