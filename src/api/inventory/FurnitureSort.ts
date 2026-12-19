import type { GroupItem } from './GroupItem';

/**
 * Build 116's furni inventory sort menu (`sort.options`, `FurniGridView.compareItems`), in the order the menu lists
 * them, each with its English text. `classic` keeps the inventory's own order.
 */
export const INVENTORY_FURNI_SORTS = [
    ['classic', 'Default order'],
    ['newest', 'Newest'],
    ['oldest', 'Oldest'],
    ['most_owned', 'Most owned'],
    ['least_owned', 'Least owned'],
    ['name_az', 'Name A–Z'],
    ['name_za', 'Name Z–A']
] as const;

export type InventoryFurniSort = (typeof INVENTORY_FURNI_SORTS)[number][0];

export const isInventoryFurniSort = (value: string): value is InventoryFurniSort => INVENTORY_FURNI_SORTS.some(([id]) => id === value);

/** What the sort reads off a group: unseen items, its age (newest item id), how many it holds and its name. */
export interface InventoryFurniSortSubject {
    hasUnseenItems: boolean;
    sequence: number;
    itemCount: number;
    name: string;
}

/** As build 116: groups with unseen items first, then the chosen order (ties by name). */
export const compareInventoryFurniGroups = (sort: InventoryFurniSort, a: InventoryFurniSortSubject, b: InventoryFurniSortSubject): number => {
    const unseen = Number(b.hasUnseenItems) - Number(a.hasUnseenItems);

    if (unseen !== 0) return unseen;

    const byName = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

    switch (sort) {
        case 'newest':
            return b.sequence - a.sequence || byName;
        case 'oldest':
            return a.sequence - b.sequence || byName;
        case 'most_owned':
            return b.itemCount - a.itemCount || byName;
        case 'least_owned':
            return a.itemCount - b.itemCount || byName;
        case 'name_za':
            return -byName;
        default:
            return byName;
    }
};

const sortSubject = (group: GroupItem): InventoryFurniSortSubject => {
    const items = group.items ?? [];
    // Item ids grow with every furni the hotel makes: a group's newest item says how new it is.
    const sequence = items.reduce((newest, item) => Math.max(newest, Math.abs(item?.id ?? 0)), 0);

    return { hasUnseenItems: !!group.hasUnseenItems, sequence, itemCount: group.getTotalCount?.() ?? items.length, name: group.name ?? '' };
};

/** The groups in the chosen order; `classic` returns them as they are. */
export const sortFurnitureGroupItems = (groups: GroupItem[], sort: InventoryFurniSort): GroupItem[] => {
    if (sort === 'classic' || groups.length < 2) return groups;

    const subjects = new Map(groups.map((group) => [group, sortSubject(group)]));

    return [...groups].sort((a, b) => compareInventoryFurniGroups(sort, subjects.get(a), subjects.get(b)));
};
