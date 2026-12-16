import { describe, expect, it } from 'vitest';
import { inventoryPageOfSelection, reselectInventoryItem } from './InventorySelection';

describe('reselectInventoryItem', () => {
    it("keeps the selected id but takes the new list's copy of it", () => {
        const old = { id: 2, active: false };
        const fresh = { id: 2, active: true };

        expect(reselectInventoryItem([{ id: 1, active: false }, fresh], old)).toBe(fresh);
    });

    it('falls back to the first item, or to nothing for an empty list', () => {
        expect(reselectInventoryItem([{ id: 1 }], { id: 9 })).toEqual({ id: 1 });
        expect(reselectInventoryItem([{ id: 1 }], null)).toEqual({ id: 1 });
        expect(reselectInventoryItem([], { id: 1 })).toBeNull();
    });
});

describe('inventoryPageOfSelection', () => {
    const items = Array.from({ length: 450 }, (_, index) => ({ key: `item${index}` }));
    const keyOf = (item: { key: string }) => item.key;

    it('stays on the page that shows the selected item', () => {
        expect(inventoryPageOfSelection(items, items[250], keyOf, 200)).toBe(1);
        expect(inventoryPageOfSelection(items, { key: 'item420' }, keyOf, 200)).toBe(2);
    });

    it('goes to the first page when nothing or an item outside the list is selected', () => {
        expect(inventoryPageOfSelection(items, null, keyOf, 200)).toBe(0);
        expect(inventoryPageOfSelection(items, { key: 'gone' }, keyOf, 200)).toBe(0);
    });
});
