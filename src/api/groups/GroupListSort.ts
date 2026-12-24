/** The orders of the player's own group lists (groups.sort.*), as the server numbers them. */
export const GroupListSort = {
    NAME_ASCENDING: 0,
    NAME_DESCENDING: 1,
    OLDEST_JOIN: 2,
    NEWEST_JOIN: 3,
    MOST_MEMBERS: 4,
    FEWEST_MEMBERS: 5
} as const;

/** The order menu, top to bottom. */
export const GROUP_LIST_SORTS: readonly number[] = [
    GroupListSort.NEWEST_JOIN,
    GroupListSort.OLDEST_JOIN,
    GroupListSort.NAME_ASCENDING,
    GroupListSort.NAME_DESCENDING,
    GroupListSort.MOST_MEMBERS,
    GroupListSort.FEWEST_MEMBERS
];

/** Lists 0..2 (all mine, owned, administrated) can be ordered; invitations, trending and newest have their own order. */
export const isGroupListSortable = (listType: number): boolean => listType >= 0 && listType <= 2;
