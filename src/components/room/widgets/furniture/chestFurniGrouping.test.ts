import type { IChestFurniStoredItem } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import { chestFurniDisplayName, groupStoredFurni } from './chestFurniGrouping';

const item = (values: Record<string, unknown>) =>
    ({ inventoryId: 1, wallItem: false, baseItemId: 5, legacyPosterId: '', specialType: 1, stuffData: {}, ...values }) as unknown as IChestFurniStoredItem;

describe('wired chest furni groups', () => {
    it('keeps posters apart and names each by its own number', () => {
        const posters = groupStoredFurni([
            item({ inventoryId: 1, wallItem: true, specialType: 6, legacyPosterId: '12' }),
            item({ inventoryId: 2, wallItem: true, specialType: 6, legacyPosterId: '12' }),
            item({ inventoryId: 3, wallItem: true, specialType: 6, legacyPosterId: '13' })
        ]);
        const localize = (key: string) => (key === 'poster_12_name' ? 'Lapland' : key);
        const names = posters.map((group) =>
            chestFurniDisplayName(
                group,
                localize,
                () => 'floor',
                () => 'Poster'
            )
        );

        expect(posters.map((group) => group.quantity)).toEqual([2, 1]);
        expect(names).toEqual(['Lapland', 'Poster']);
    });

    it('splits a furni with a rarity by its level', () => {
        const groups = groupStoredFurni([
            item({ inventoryId: 1, specialType: 19, stuffData: { rarityLevel: 1 } }),
            item({ inventoryId: 2, specialType: 19, stuffData: { rarityLevel: 4 } }),
            item({ inventoryId: 3, specialType: 19, stuffData: { rarityLevel: 4 } })
        ]);

        expect(groups.map((group) => group.quantity)).toEqual([1, 2]);
    });
});
