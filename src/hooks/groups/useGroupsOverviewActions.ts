import { CreateLinkEvent, GetGroupListComposer, HabboClubLevelEnum } from '@octane/renderer';
import { GetClubMemberLevel, GetGroupInformation, type GroupListRequest, isGroupListSortable, SendMessageComposer, TryVisitRoom } from '../../api';
import { onSessionReset } from '../../api/octane/session/SessionLifecycle';
import { useGroupInvitationsStore } from '../../state/groupInvitationsStore';
import { useGroupsOverviewStore } from '../../state/groupsOverviewStore';

/*
 * The imperative half of AIR's groups overview (GroupsController): opening it, switching lists, the search with its
 * 300 ms timer, the pages, and the row and window links. The store decides what to ask; this file sends it.
 */

/** AIR's search timer: the list is asked 300 ms after the last key. */
export const GROUPS_SEARCH_DELAY_MS = 300;

let searchTimer: ReturnType<typeof setTimeout> | null = null;

const stopSearchTimer = (): void => {
    if (searchTimer !== null) clearTimeout(searchTimer);

    searchTimer = null;
};

onSessionReset(stopSearchTimer);

const overview = () => useGroupsOverviewStore.getState();

/** Sends the GetGroupList requests the overview store asked for (2562), the player's own lists in the chosen order. */
export const sendGroupListRequests = (requests: GroupListRequest[]): void => {
    for (const request of requests) {
        const sortOrder = isGroupListSortable(request.listType) ? overview().sortOrder : 0;

        SendMessageComposer(new GetGroupListComposer(request.requestId, request.listType, request.chunkIndex, request.query, sortOrder));
    }
};

/** groups/open, or groups/invites with `invitations`: shows the overview, on the invitations while any are pending. */
export const openGroupsOverview = (invitations: boolean = false): void => {
    stopSearchTimer();
    sendGroupListRequests(overview().open(invitations, useGroupInvitationsStore.getState().pendingCount));
};

export const closeGroupsOverview = (): void => {
    stopSearchTimer();
    overview().close();
};

export const selectGroupsList = (listType: number): void => {
    if (listType === overview().listType) return;

    stopSearchTimer();
    sendGroupListRequests(overview().selectList(listType));
};

/** Enter in the search field, or the timer running out: the first page of the filter. */
export const submitGroupsSearch = (): void => {
    stopSearchTimer();
    sendGroupListRequests(overview().submitSearch());
};

/** The search field changed: the filter is asked once the player stops typing for 300 ms. */
export const changeGroupsSearch = (text: string): void => {
    overview().searchChanged(text);
    stopSearchTimer();
    searchTimer = setTimeout(() => {
        searchTimer = null;
        submitGroupsSearch();
    }, GROUPS_SEARCH_DELAY_MS);
};

export const selectGroupsSort = (sortOrder: number): void => sendGroupListRequests(overview().selectSort(sortOrder));

export const changeGroupsPage = (delta: number): void => sendGroupListRequests(overview().changePage(delta));

/** A row's badge, name or "View group": the group's information window (AIR link group/<id>). */
export const openOverviewGroup = (groupId: number): void => {
    if (groupId > 0) GetGroupInformation(groupId);
};

/** A row's home room link (AIR navigator/goto/<id>). */
export const openOverviewHomeRoom = (roomId: number): void => {
    if (roomId > 0) TryVisitRoom(roomId);
};

/**
 * "Create group": AIR asks Habbo Club first (the HC centre and a bubble), else opens the creator. Returns false when
 * the player needs HC, so the caller can show the bubble.
 */
export const createGroupFromOverview = (): boolean => {
    if (GetClubMemberLevel() === HabboClubLevelEnum.NO_CLUB) {
        CreateLinkEvent('habboUI/open/hccenter');

        return false;
    }

    CreateLinkEvent('groups/create');

    return true;
};

const ACTIONS = {
    openGroupsOverview,
    closeGroupsOverview,
    selectGroupsList,
    changeGroupsSearch,
    submitGroupsSearch,
    changeGroupsPage,
    selectGroupsSort,
    openOverviewGroup,
    openOverviewHomeRoom,
    createGroupFromOverview
};

/** The overview actions, for views; module functions, so the object never changes. */
export const useGroupsOverviewActions = () => ACTIONS;
