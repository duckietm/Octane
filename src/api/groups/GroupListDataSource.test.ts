import type { GroupListEntryData } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import {
    createGroupListSource,
    type GroupListResult,
    type GroupListSource,
    getGroupListPageCount,
    invalidateGroupListSource,
    normalizeGroupListQuery,
    receiveGroupListResult,
    requestGroupListPage
} from './GroupListDataSource';

const row = (groupId: number): GroupListEntryData => ({
    groupId,
    name: `Group ${groupId}`,
    description: '',
    badgeCode: 'b01',
    memberCount: 1,
    role: 0,
    homeRoomId: 0,
    invitationId: 0,
    inviterId: 0,
    inviterName: '',
    trendingScore: 0,
    creationDate: ''
});

const rows = (from: number, count: number) => Array.from({ length: count }, (_, index) => row(from + index));

const reply = (
    source: GroupListSource,
    requestId: number,
    chunkIndex: number,
    totalResults: number,
    overrides: Partial<GroupListResult> = {}
): GroupListResult => ({
    requestId,
    resultCode: 0,
    listType: source.listType,
    chunkIndex,
    chunkSize: 100,
    query: source.query,
    totalResults,
    entries: rows(chunkIndex * 100, Math.max(0, Math.min(100, totalResults - chunkIndex * 100))),
    ...overrides
});

describe('GroupListDataSource (AIR chunks of 100, pages of 20)', () => {
    it('trims the filter to 30 characters and counts at least one page', () => {
        expect(normalizeGroupListQuery(`  ${'x'.repeat(40)}  `)).toHaveLength(30);
        expect(normalizeGroupListQuery('  Builders ')).toBe('Builders');
        expect(getGroupListPageCount(0)).toBe(1);
        expect(getGroupListPageCount(41)).toBe(3);
    });

    it('asks the chunk of a page, delivers its slice on the reply and serves the next pages from the cache', () => {
        const first = requestGroupListPage(createGroupListSource(), 4, '', 0, 0);

        expect(first.send).toEqual([{ requestId: 1, listType: 4, chunkIndex: 0, query: '' }]);
        expect(first.page).toBeNull();

        const answered = receiveGroupListResult(first.source, reply(first.source, 1, 0, 150), 10);

        expect(answered.page?.entries.map((entry) => entry.groupId)).toEqual(rows(0, 20).map((entry) => entry.groupId));
        expect(answered.page?.totalResults).toBe(150);
        expect(answered.send).toEqual([]);

        const second = requestGroupListPage(answered.source, 4, '', 1, 20);

        expect(second.send).toEqual([]);
        expect(second.page?.entries[0].groupId).toBe(20);
    });

    it('asks the next chunk ahead on the last-but-one page of a chunk', () => {
        const first = requestGroupListPage(createGroupListSource(), 0, '', 0, 0);
        const answered = receiveGroupListResult(first.source, reply(first.source, 1, 0, 250), 0);
        const fourth = requestGroupListPage(answered.source, 0, '', 3, 0);

        expect(fourth.page?.entries[0].groupId).toBe(60);
        expect(fourth.send).toEqual([{ requestId: 2, listType: 0, chunkIndex: 1, query: '' }]);
    });

    it('asks a cached chunk again after 60 s, while still showing it', () => {
        const first = requestGroupListPage(createGroupListSource(), 5, '', 0, 0);
        const answered = receiveGroupListResult(first.source, reply(first.source, 1, 0, 10), 0);
        const later = requestGroupListPage(answered.source, 5, '', 0, 60_001);

        expect(later.page?.entries).toHaveLength(10);
        expect(later.send).toEqual([{ requestId: 2, listType: 5, chunkIndex: 0, query: '' }]);
    });

    it('drops replies it did not ask for, of another list or filter, of another chunk size, and after an invalidation', () => {
        const first = requestGroupListPage(createGroupListSource(), 4, 'build', 0, 0);

        expect(receiveGroupListResult(first.source, reply(first.source, 9, 0, 5), 0).page).toBeNull();
        expect(receiveGroupListResult(first.source, reply(first.source, 1, 0, 5, { listType: 5 }), 0).page).toBeNull();
        expect(receiveGroupListResult(first.source, reply(first.source, 1, 0, 5, { query: 'other' }), 0).page).toBeNull();
        expect(receiveGroupListResult(first.source, reply(first.source, 1, 0, 5, { chunkSize: 50 }), 0).page).toBeNull();
        expect(receiveGroupListResult(invalidateGroupListSource(first.source), reply(first.source, 1, 0, 5), 0).page).toBeNull();
        // The server's filter is compared without case.
        expect(receiveGroupListResult(first.source, reply(first.source, 1, 0, 5, { query: 'BUILD' }), 0).page?.entries).toHaveLength(5);
    });

    it('reports the error of the chunk on screen', () => {
        const first = requestGroupListPage(createGroupListSource(), 3, '', 0, 0);

        expect(receiveGroupListResult(first.source, reply(first.source, 1, 0, 0, { resultCode: 8 }), 0).error).toBe(8);
    });

    it('starts over on another list or filter, and moves the page back when the list shrank', () => {
        const first = requestGroupListPage(createGroupListSource(), 4, '', 0, 0);
        const answered = receiveGroupListResult(first.source, reply(first.source, 1, 0, 100), 0);
        const other = requestGroupListPage(answered.source, 4, 'a', 0, 0);

        expect(other.page).toBeNull();
        expect(other.send).toEqual([{ requestId: 2, listType: 4, chunkIndex: 0, query: 'a' }]);

        const last = requestGroupListPage(answered.source, 4, '', 4, 60_001);
        const shrunk = receiveGroupListResult(last.source, reply(last.source, 2, 0, 30), 0);

        expect(shrunk.page?.pageIndex).toBe(1);
        expect(shrunk.page?.entries.map((entry) => entry.groupId)).toEqual(rows(20, 10).map((entry) => entry.groupId));
    });
});
