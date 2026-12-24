/* @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { clearBadgeRarityFromPacket, rememberBadgeRarityFromPacket } from './badgeRarity';
import { ownedBadgeRarityGroups } from './badgeRarityFilter';

afterEach(clearBadgeRarityFromPacket);

describe('ownedBadgeRarityGroups', () => {
    it('lists only the groups the user has, uncommon with the common ones', () => {
        rememberBadgeRarityFromPacket([
            { badgeCode: 'A', ownerCount: 1, badgeRarityId: 3 },
            { badgeCode: 'B', ownerCount: 1, badgeRarityId: 1 }
        ]);

        expect(ownedBadgeRarityGroups(['A', 'B', 'C'])).toEqual([0, 3]);
        expect(ownedBadgeRarityGroups([])).toEqual([]);
    });
});
