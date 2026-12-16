/**
 * The item to keep selected after a list came in again: the list's own copy of the selected item (a packet rebuilds the items, so the old copy carries
 * stale fields such as `active`), else the first item, else nothing.
 */
export const reselectInventoryItem = <T extends { id: number }>(items: readonly T[], selected: T | null): T | null =>
    (selected ? items.find((item) => item.id === selected.id) : undefined) ?? items[0] ?? null;

/**
 * The page that shows the selected item, or the first page when it is not in the list. The furni grid used to go back
 * to the first page on every inventory change, so placing a furni from page 2 jumped the grid away from the selection.
 */
export const inventoryPageOfSelection = <T>(items: readonly T[], selected: T | null, keyOf: (item: T) => string, pageSize: number): number => {
    if (!selected || pageSize <= 0) return 0;

    const key = keyOf(selected);
    const index = items.findIndex((item) => item === selected || keyOf(item) === key);

    return index < 0 ? 0 : Math.floor(index / pageSize);
};
