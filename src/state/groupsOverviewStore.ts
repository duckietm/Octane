import type { GroupListEntryData, GroupSummaryData } from '@octane/renderer';
import {
    createGroupListSource,
    GROUP_LIST_PAGE_SIZE,
    type GroupListPage,
    type GroupListRequest,
    type GroupListResult,
    type GroupListSource,
    type GroupListStep,
    getGroupListPageCount,
    invalidateGroupListSource,
    normalizeGroupListQuery,
    receiveGroupListResult,
    requestGroupListPage
} from '../api/groups/GroupListDataSource';
import { GroupListSort, isGroupListSortable } from '../api/groups/GroupListSort';
import { onSessionReset } from '../api/octane/session/SessionLifecycle';
import { createOctaneStore } from './createOctaneStore';

/**
 * The list half of AIR's GroupsController: the groups overview window, its six lists (0 all mine, 1 owned,
 * 2 administrated, 3 invitations, 4 trending, 5 newest), the name filter, the page on screen and the live fixes of the
 * page (an invitation pushed or removed, a fresh group summary). Every action that may ask the server returns the
 * GetGroupList requests to send; `useGroupsOverviewActions` sends them. Invitation state (pending count, actions in
 * flight, popups) stays in groupInvitationsStore.
 */

export const GroupsOverviewList = {
    ALL: 0,
    OWNED: 1,
    ADMINISTRATED: 2,
    INVITATIONS: 3,
    TRENDING: 4,
    NEWEST: 5
} as const;

/** The lists in AIR's navigation order: Discover (trending, newest), then Your groups. */
export const GROUPS_OVERVIEW_NAVIGATION = [
    GroupsOverviewList.TRENDING,
    GroupsOverviewList.NEWEST,
    GroupsOverviewList.ALL,
    GroupsOverviewList.OWNED,
    GroupsOverviewList.ADMINISTRATED,
    GroupsOverviewList.INVITATIONS
] as const;

export interface GroupsOverviewState {
    isOpen: boolean;
    /** AIR opens on trending. */
    listType: number;
    /** The order of the player's own lists (GroupListSort). */
    sortOrder: number;
    /** The search field as typed. */
    searchText: string;
    /** The filter sent: trimmed, at most 30 characters. */
    query: string;
    pageIndex: number;
    totalResults: number;
    entries: GroupListEntryData[];
    isLoading: boolean;
    /** groups.result code of the page asked for, 0 = none. */
    errorCode: number;
    /** A page was asked and is not here yet. */
    waiting: boolean;
    /** The rows on screen are a page the server sent (not a search being typed). */
    pageLoaded: boolean;
    /** A refresh came while a page was on its way: ask again when it lands. */
    refreshQueued: boolean;
    /** The 300 ms search timer runs. */
    searchPending: boolean;
    source: GroupListSource;

    /** groups/open (list 3 when invitations are pending) or groups/invites (always list 3). */
    open: (invitations: boolean, pendingCount: number, now?: number) => GroupListRequest[];
    close: () => void;
    selectList: (listType: number, now?: number) => GroupListRequest[];
    /** Another order of the player's own lists: the first page again in that order. */
    selectSort: (sortOrder: number, now?: number) => GroupListRequest[];
    /** The search field changed: the list waits for the timer (the caller starts it). */
    searchChanged: (text: string) => void;
    /** The timer ran out or Enter was pressed: the first page of the filter. */
    submitSearch: (now?: number) => GroupListRequest[];
    changePage: (delta: number, now?: number) => GroupListRequest[];
    listResult: (result: GroupListResult, now?: number) => GroupListRequest[];
    /** Something the page shows changed on the server (memberships, details, a deactivated group). */
    refreshVisiblePage: (now?: number) => GroupListRequest[];
    /** A 1022 add: prepended to the first page of list 3 when it is on screen. */
    invitationAdded: (entry: GroupListEntryData, now?: number) => GroupListRequest[];
    /** An invitation gone (accepted, rejected, removed by the server). */
    invitationRemoved: (invitationId: number, pendingCount: number, now?: number) => GroupListRequest[];
    /** Fresh data of a group (2354 with a group). */
    updateGroup: (group: GroupSummaryData) => void;
    /** A reject all went through: list 3 starts again from its first page. */
    rejectAllDone: (now?: number) => GroupListRequest[];
    reset: () => void;
}

type DataKeys = { [K in keyof GroupsOverviewState]: GroupsOverviewState[K] extends (...args: never[]) => unknown ? never : K }[keyof GroupsOverviewState];
type Draft = Pick<GroupsOverviewState, DataKeys>;

const initialData = (): Draft => ({
    isOpen: false,
    listType: GroupsOverviewList.TRENDING,
    sortOrder: GroupListSort.NEWEST_JOIN,
    searchText: '',
    query: '',
    pageIndex: 0,
    totalResults: 0,
    entries: [],
    isLoading: false,
    errorCode: 0,
    waiting: false,
    pageLoaded: false,
    refreshQueued: false,
    searchPending: false,
    source: createGroupListSource()
});

const pickData = (state: GroupsOverviewState): Draft => {
    const data = initialData();

    for (const key of Object.keys(data) as DataKeys[]) (data as Record<DataKeys, unknown>)[key] = state[key];

    return data;
};

/** Pages of the list on screen. */
export const selectGroupsOverviewPageCount = (state: Pick<GroupsOverviewState, 'totalResults'>): number => getGroupListPageCount(state.totalResults);

const requestPage = (draft: Draft, now: number): GroupListRequest[] => {
    draft.searchPending = false;
    draft.waiting = true;
    draft.pageLoaded = false;
    draft.refreshQueued = false;
    draft.isLoading = true;

    return applyStep(draft, requestGroupListPage(draft.source, draft.listType, draft.query, draft.pageIndex, now), now);
};

const onPageData = (draft: Draft, page: GroupListPage, now: number): GroupListRequest[] => {
    draft.waiting = false;

    if (draft.refreshQueued) {
        draft.source = invalidateGroupListSource(draft.source);

        return requestPage(draft, now);
    }

    draft.isLoading = false;
    draft.errorCode = 0;
    draft.entries = page.entries;
    draft.pageIndex = page.pageIndex;
    draft.totalResults = page.totalResults;
    draft.pageLoaded = true;

    return [];
};

const onPageError = (draft: Draft, code: number, now: number): GroupListRequest[] => {
    draft.waiting = false;

    if (draft.refreshQueued) {
        draft.source = invalidateGroupListSource(draft.source);

        return requestPage(draft, now);
    }

    draft.isLoading = false;
    draft.entries = [];
    draft.errorCode = code;

    return [];
};

function applyStep(draft: Draft, step: GroupListStep, now: number): GroupListRequest[] {
    draft.source = step.source;

    const send = [...step.send];

    if (step.page) send.push(...onPageData(draft, step.page, now));
    else if (step.error !== null) send.push(...onPageError(draft, step.error, now));

    return send;
}

const refresh = (draft: Draft, now: number): GroupListRequest[] => {
    if (!draft.isOpen || draft.searchPending) {
        draft.source = invalidateGroupListSource(draft.source);
        draft.waiting = false;

        return [];
    }

    if (draft.waiting) {
        draft.refreshQueued = true;

        return [];
    }

    draft.source = invalidateGroupListSource(draft.source);

    return requestPage(draft, now);
};

const resetSelection = (draft: Draft, listType: number): void => {
    draft.listType = listType;
    draft.pageIndex = 0;
    draft.query = '';
    draft.searchText = '';
    draft.searchPending = false;
};

export const useGroupsOverviewStore = createOctaneStore<GroupsOverviewState>()((set, get) => {
    /** Runs an action on a copy of the data and keeps the result. */
    const mutate = (action: (draft: Draft) => GroupListRequest[]): GroupListRequest[] => {
        const draft = pickData(get());
        const send = action(draft);

        set(draft);

        return send;
    };

    return {
        ...initialData(),

        open: (invitations, pendingCount, now = Date.now()) =>
            mutate((draft) => {
                if (invitations || pendingCount > 0) resetSelection(draft, GroupsOverviewList.INVITATIONS);

                draft.isOpen = true;
                draft.searchPending = false;

                return requestPage(draft, now);
            }),

        close: () => set({ isOpen: false }),

        selectList: (listType, now = Date.now()) =>
            mutate((draft) => {
                if (listType === draft.listType) return [];

                resetSelection(draft, listType);

                return requestPage(draft, now);
            }),

        selectSort: (sortOrder, now = Date.now()) =>
            mutate((draft) => {
                if (sortOrder === draft.sortOrder) return [];

                draft.sortOrder = sortOrder;
                draft.source = invalidateGroupListSource(draft.source);

                if (!isGroupListSortable(draft.listType) || draft.searchPending) return [];

                draft.pageIndex = 0;

                return requestPage(draft, now);
            }),

        searchChanged: (text) =>
            set((state) => ({
                searchText: text,
                query: normalizeGroupListQuery(text),
                source: invalidateGroupListSource(state.source),
                pageLoaded: false,
                waiting: false,
                isLoading: true,
                searchPending: true
            })),

        submitSearch: (now = Date.now()) =>
            mutate((draft) => {
                draft.pageIndex = 0;

                return requestPage(draft, now);
            }),

        changePage: (delta, now = Date.now()) =>
            mutate((draft) => {
                const next = Math.max(0, Math.min(getGroupListPageCount(draft.totalResults) - 1, draft.pageIndex + delta));

                if (draft.waiting || next === draft.pageIndex) return [];

                draft.pageIndex = next;

                return requestPage(draft, now);
            }),

        listResult: (result, now = Date.now()) => mutate((draft) => applyStep(draft, receiveGroupListResult(draft.source, result, now), now)),

        refreshVisiblePage: (now = Date.now()) => mutate((draft) => refresh(draft, now)),

        invitationAdded: (entry, now = Date.now()) =>
            mutate((draft) => {
                if (draft.listType !== GroupsOverviewList.INVITATIONS) return [];

                if (!draft.isOpen) {
                    draft.source = invalidateGroupListSource(draft.source);
                    draft.waiting = false;

                    return [];
                }

                if (!entry.name.toLowerCase().includes(draft.query.toLowerCase())) return [];

                if (!draft.pageLoaded || draft.pageIndex !== 0) return refresh(draft, now);

                draft.source = invalidateGroupListSource(draft.source);

                if (draft.entries.some((row) => row.invitationId === entry.invitationId)) return [];

                // The page keeps at most 20 rows.
                draft.entries = [entry, ...draft.entries].slice(0, GROUP_LIST_PAGE_SIZE);
                draft.totalResults += 1;

                return [];
            }),

        invitationRemoved: (invitationId, pendingCount, now = Date.now()) =>
            mutate((draft) => {
                if (draft.listType !== GroupsOverviewList.INVITATIONS) return [];

                if (!draft.pageLoaded) return refresh(draft, now);

                draft.source = invalidateGroupListSource(draft.source);

                if (draft.entries.some((row) => row.invitationId === invitationId)) {
                    draft.entries = draft.entries.filter((row) => row.invitationId !== invitationId);
                    draft.totalResults = Math.max(0, draft.totalResults - 1);

                    const pageCount = getGroupListPageCount(draft.totalResults);

                    if (draft.pageIndex >= pageCount) {
                        draft.pageIndex = pageCount - 1;

                        return refresh(draft, now);
                    }

                    // A later page has rows to fill the gap with.
                    if ((draft.pageIndex + 1) * GROUP_LIST_PAGE_SIZE <= draft.totalResults) return refresh(draft, now);

                    return [];
                }

                if (!draft.query.length && draft.pageIndex === 0) {
                    draft.totalResults = pendingCount;

                    return [];
                }

                return refresh(draft, now);
            }),

        updateGroup: (group) =>
            set((state) => ({
                entries: state.entries.map((row) =>
                    row.groupId === group.groupId
                        ? {
                              ...row,
                              name: group.name,
                              description: group.description,
                              badgeCode: group.badgeCode,
                              memberCount: group.memberCount,
                              role: group.role,
                              homeRoomId: group.homeRoomId
                          }
                        : row
                )
            })),

        rejectAllDone: (now = Date.now()) =>
            mutate((draft) => {
                if (draft.listType !== GroupsOverviewList.INVITATIONS) return [];

                draft.pageIndex = 0;

                return refresh(draft, now);
            }),

        reset: () => set(initialData())
    };
});

// AIR forgets the lists and hides the window when the player signs in again.
onSessionReset(() => useGroupsOverviewStore.getState().reset());
