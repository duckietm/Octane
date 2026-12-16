/* @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { FurnitureItem } from './FurnitureItem';
import { GroupItem } from './GroupItem';

const item = (ref: number, locked: boolean): FurnitureItem => {
    const value = new FurnitureItem({ itemId: ref, ref, spriteId: 1, category: 1, isGroupable: true } as never);

    value.locked = locked;

    return value;
};

const roomEngine = { getFurnitureFloorIconUrl: () => '', getFurnitureWallIconUrl: () => '' } as never;

const group = (...items: FurnitureItem[]): GroupItem => {
    const value = new GroupItem(1, 1, roomEngine);

    for (const furni of items) value.push(furni);

    return value;
};

describe('GroupItem.getLastUnlockedItem', () => {
    it('skips locked items at the end of the stack', () => {
        const stack = group(item(1, false), item(2, false), item(3, true));

        expect(stack.getLastItem()?.ref).toBe(3);
        expect(stack.getLastUnlockedItem()?.ref).toBe(2);
    });

    it('has none when every item is locked', () => {
        expect(group(item(1, true), item(2, true)).getLastUnlockedItem()).toBeNull();
    });
});
