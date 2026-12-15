/* @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { FurnitureItem, GroupItem } from '../../api';
import { lockTradeOfferedItems } from './useInventoryTrade';

const item = (ref: number, locked: boolean): FurnitureItem => {
    const value = new FurnitureItem({ itemId: ref, ref, spriteId: 1, category: 1, isGroupable: false } as never);

    value.locked = locked;

    return value;
};

/** Enough of a room engine for GroupItem.prepareGroup, which asks it for an icon. */
const roomEngine = { getFurnitureFloorIconUrl: () => '', getFurnitureWallIconUrl: () => '' } as never;

const group = (...items: FurnitureItem[]): GroupItem => {
    const value = new GroupItem(1, 1, roomEngine);

    for (const furni of items) value.push(furni);

    return value;
};

const lockStates = (groups: GroupItem[]): boolean[] =>
    groups.flatMap((groupItem) => {
        const states: boolean[] = [];

        for (let index = 0; index < groupItem.getTotalCount(); index++) states.push(groupItem.getItemByIndex(index).locked);

        return states;
    });

describe('lockTradeOfferedItems', () => {
    it('locks the offered items in copies and leaves the inventory objects alone', () => {
        const original = group(item(1, false), item(2, false));
        const groups = lockTradeOfferedItems([original], [1], new Set());

        expect(groups[0]).not.toBe(original);
        expect(lockStates(groups)).toEqual([true, false]);
        expect(lockStates([original])).toEqual([false, false]);
    });

    it('keeps a lock the trade did not set, such as an item in the recycler', () => {
        const groups = lockTradeOfferedItems([group(item(1, false), item(2, true))], [1], new Set());

        expect(lockStates(groups)).toEqual([true, true]);
    });

    it('unlocks only what an earlier offer locked and this one no longer holds', () => {
        const groups = lockTradeOfferedItems([group(item(1, true), item(2, true), item(3, true))], [2], new Set([1, 2]));

        expect(lockStates(groups)).toEqual([false, true, true]);
    });

    it('hands back the same array when nothing changes', () => {
        const groups = [group(item(1, true))];

        expect(lockTradeOfferedItems(groups, [1], new Set([1]))).toBe(groups);
    });
});
