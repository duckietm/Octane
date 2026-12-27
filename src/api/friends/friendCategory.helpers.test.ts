import type { FriendCategoryData } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import { withUpdatedFriendCategories } from './friendCategory.helpers';
import { MessengerSettings } from './MessengerSettings';

describe('withUpdatedFriendCategories', () => {
    it('preserves limits and replaces categories, including an empty server list', () => {
        const settings = new MessengerSettings(100, 200, 300, [{ id: 1, name: 'Old' } as unknown as FriendCategoryData]);
        const updated = withUpdatedFriendCategories(settings, [{ id: 2, name: 'New' } as unknown as FriendCategoryData]);
        const cleared = withUpdatedFriendCategories(updated, []);

        expect(updated).toMatchObject({ userFriendLimit: 100, normalFriendLimit: 200, extendedFriendLimit: 300 });
        expect(updated.categories.map((category) => category.id)).toEqual([2]);
        expect(cleared.categories).toEqual([]);
    });
});
