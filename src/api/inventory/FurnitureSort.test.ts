import { describe, expect, it } from 'vitest';
import { compareInventoryFurniGroups, type InventoryFurniSortSubject, isInventoryFurniSort, sortFurnitureGroupItems } from './FurnitureSort';
import type { GroupItem } from './GroupItem';

const subject = (name: string, sequence: number, itemCount: number, hasUnseenItems = false): InventoryFurniSortSubject => ({
    name,
    sequence,
    itemCount,
    hasUnseenItems
});

const order = (sort: Parameters<typeof compareInventoryFurniGroups>[0], subjects: InventoryFurniSortSubject[]) =>
    [...subjects].sort((a, b) => compareInventoryFurniGroups(sort, a, b)).map((s) => s.name);

describe('inventory furni sort (build 116)', () => {
    const chair = subject('Chair', 30, 1);
    const bed = subject('bed', 10, 5);
    const table = subject('Table', 20, 3);

    it('orders by age', () => {
        expect(order('newest', [chair, bed, table])).toEqual(['Chair', 'Table', 'bed']);
        expect(order('oldest', [chair, bed, table])).toEqual(['bed', 'Table', 'Chair']);
    });

    it('orders by how many are owned', () => {
        expect(order('most_owned', [chair, bed, table])).toEqual(['bed', 'Table', 'Chair']);
        expect(order('least_owned', [chair, bed, table])).toEqual(['Chair', 'Table', 'bed']);
    });

    it('orders by name, ignoring case', () => {
        expect(order('name_az', [chair, bed, table])).toEqual(['bed', 'Chair', 'Table']);
        expect(order('name_za', [chair, bed, table])).toEqual(['Table', 'Chair', 'bed']);
    });

    it('puts groups with unseen items first in every order', () => {
        expect(order('name_az', [chair, subject('Zebra', 1, 1, true), bed])[0]).toBe('Zebra');
    });

    it('leaves the default order alone', () => {
        const groups = [{ name: 'b' }, { name: 'a' }] as unknown as GroupItem[];

        expect(sortFurnitureGroupItems(groups, 'classic')).toBe(groups);
    });

    it('knows its own ids only', () => {
        expect(isInventoryFurniSort('newest')).toBe(true);
        expect(isInventoryFurniSort('price')).toBe(false);
    });
});
