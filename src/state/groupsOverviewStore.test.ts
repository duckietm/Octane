import type { GroupListEntryData } from '@octane/renderer';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GroupListRequest } from '../api/groups/GroupListDataSource';
import { resetSession } from '../api/octane/session/SessionLifecycle';
import { GroupsOverviewList, useGroupsOverviewStore } from './groupsOverviewStore';

const store = () => useGroupsOverviewStore.getState();

const row = (groupId: number, invitationId = 0, name = `Group ${groupId}`): GroupListEntryData => ({
    groupId,
    name,
    description: '',
    badgeCode: 'b01',
    memberCount: 3,
    role: 0,
    homeRoomId: 0,
    invitationId,
    inviterId: 0,
    inviterName: '',
    trendingScore: 0,
    creationDate: ''
});

/** Answers a request with the given rows (all of the list's rows, sliced to the chunk). */
const answer = (request: GroupListRequest, all: GroupListEntryData[], now = 0): GroupListRequest[] =>
    store().listResult(
        {
            requestId: request.requestId,
            resultCode: 0,
            listType: request.listType,
            chunkIndex: request.chunkIndex,
            chunkSize: 100,
            query: request.query,
            totalResults: all.length,
            entries: all.slice(request.chunkIndex * 100, request.chunkIndex * 100 + 100)
        },
        now
    );

describe('groupsOverviewStore (AIR GroupsController lists)', () => {
    beforeEach(() => store().reset());

    it('opens on trending, or on the invitations while any are pending or for groups/invites', () => {
        expect(store().open(false, 0, 0)).toEqual([{ requestId: 1, listType: GroupsOverviewList.TRENDING, chunkIndex: 0, query: '' }]);
        expect(store()).toMatchObject({ isOpen: true, isLoading: true });

        store().reset();
        expect(store().open(false, 2, 0)[0].listType).toBe(GroupsOverviewList.INVITATIONS);

        store().reset();
        expect(store().open(true, 0, 0)[0].listType).toBe(GroupsOverviewList.INVITATIONS);
    });

    it('shows the page of the reply and asks nothing for a list already on screen', () => {
        const [request] = store().open(false, 0, 0);

        answer(request, [row(1), row(2)]);

        expect(store()).toMatchObject({ isLoading: false, pageLoaded: true, totalResults: 2, pageIndex: 0 });
        expect(store().entries.map((entry) => entry.groupId)).toEqual([1, 2]);
        expect(store().selectList(GroupsOverviewList.TRENDING)).toEqual([]);
        expect(store().selectList(GroupsOverviewList.OWNED, 0)).toEqual([{ requestId: 2, listType: 1, chunkIndex: 0, query: '' }]);
    });

    it('asks the first page again in another order, and only for an own list', () => {
        store().open(false, 0, 0);
        expect(store().selectSort(0, 0)).toEqual([]);

        const [request] = store().selectList(GroupsOverviewList.ALL, 0);
        answer(
            request,
            Array.from({ length: 40 }, (_, index) => row(index + 1))
        );
        store().changePage(1, 0);
        expect(store().selectSort(0, 0)).toEqual([]);
        expect(store().selectSort(4, 0)).toEqual([{ requestId: 3, listType: 0, chunkIndex: 0, query: '' }]);
        expect(store()).toMatchObject({ sortOrder: 4, pageIndex: 0, isLoading: true });
    });

    it('clears the filter on another list and waits for the timer while a search is typed', () => {
        store().open(false, 0, 0);
        store().searchChanged('  Builders club with a very long name indeed  ');

        expect(store()).toMatchObject({ query: 'Builders club with a very long', searchPending: true, isLoading: true });
        expect(store().submitSearch(0)).toEqual([{ requestId: 2, listType: 4, chunkIndex: 0, query: 'Builders club with a very long' }]);

        store().selectList(GroupsOverviewList.NEWEST, 0);

        expect(store()).toMatchObject({ query: '', searchText: '', listType: 5 });
    });

    it('pages through the cache and stays within the pages', () => {
        const [request] = store().open(false, 0, 0);

        answer(
            request,
            Array.from({ length: 45 }, (_, index) => row(index + 1))
        );

        expect(store().changePage(-1, 0)).toEqual([]);
        expect(store().changePage(1, 0)).toEqual([]);
        expect(store().entries[0].groupId).toBe(21);
        store().changePage(1, 0);
        expect(store().changePage(1, 0)).toEqual([]);
        expect(store()).toMatchObject({ pageIndex: 2 });
        expect(store().entries.map((entry) => entry.groupId)).toEqual([41, 42, 43, 44, 45]);
    });

    it('shows the error of a failed page', () => {
        const [request] = store().open(false, 0, 0);

        store().listResult({ ...request, resultCode: 8, chunkSize: 100, totalResults: 0, entries: [] }, 0);

        expect(store()).toMatchObject({ errorCode: 8, isLoading: false, entries: [] });
    });

    it('asks again once a page lands when a refresh came while it was on its way', () => {
        const [request] = store().open(false, 0, 0);

        expect(store().refreshVisiblePage(0)).toEqual([]);
        expect(answer(request, [row(1)])).toEqual([{ requestId: 2, listType: 4, chunkIndex: 0, query: '' }]);
        expect(store().isLoading).toBe(true);
    });

    it('refreshes nothing while closed, only forgets the cache', () => {
        const [request] = store().open(false, 0, 0);

        answer(request, [row(1)]);
        store().close();

        expect(store().refreshVisiblePage(0)).toEqual([]);
        // Opened again, the list is asked again.
        expect(store().open(false, 0, 0)).toHaveLength(1);
    });

    it('prepends a pushed invitation to the first page of list 3 (20 rows at most) and removes answered ones', () => {
        const [request] = store().open(true, 20, 0);

        answer(
            request,
            Array.from({ length: 20 }, (_, index) => row(index + 1, index + 100))
        );

        expect(store().invitationAdded(row(50, 500), 0)).toEqual([]);
        expect(store().entries).toHaveLength(20);
        expect(store().entries[0].invitationId).toBe(500);
        expect(store().totalResults).toBe(21);
        // Another filter does not show it.
        expect(store().invitationAdded(row(51, 501, 'Zebra'), 0)).toEqual([]);

        // Removing a row of a list with more pages fills the page again.
        expect(store().invitationRemoved(500, 20, 0)).toEqual([{ requestId: 2, listType: 3, chunkIndex: 0, query: '' }]);
    });

    it('removes an invitation of a one-page list in place, and takes the count for one it does not show', () => {
        const [request] = store().open(true, 2, 0);

        answer(request, [row(1, 11), row(2, 12)]);

        expect(store().invitationRemoved(11, 1, 0)).toEqual([]);
        expect(store().entries.map((entry) => entry.invitationId)).toEqual([12]);
        expect(store().totalResults).toBe(1);
        expect(store().invitationRemoved(99, 4, 0)).toEqual([]);
        expect(store().totalResults).toBe(4);
    });

    it('leaves the other lists alone on invitation changes, and updates a group everywhere', () => {
        const [request] = store().open(false, 0, 0);

        answer(request, [row(7)]);

        expect(store().invitationAdded(row(8, 80), 0)).toEqual([]);
        expect(store().invitationRemoved(80, 0, 0)).toEqual([]);
        expect(store().rejectAllDone(0)).toEqual([]);

        store().updateGroup({ groupId: 7, name: 'New', description: 'd', badgeCode: 'b02', memberCount: 9, role: 1, homeRoomId: 4 });

        expect(store().entries[0]).toMatchObject({ name: 'New', memberCount: 9, role: 1, homeRoomId: 4 });
    });

    it('closes and forgets everything when the session ends', () => {
        store().open(true, 0, 0);
        resetSession('ended');

        expect(store()).toMatchObject({ isOpen: false, listType: GroupsOverviewList.TRENDING, entries: [] });
    });
});
