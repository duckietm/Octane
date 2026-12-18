import type { GroupListEntryData } from '@octane/renderer';

/*
 * AIR's GroupListDataSource, as pure functions: the groups overview shows pages of 20 rows but asks the server for
 * chunks of 100 (GetGroupList 2562 / GroupListResult 9501). Chunks are kept for 60 s, at most 3 of them; the next one
 * is asked ahead while the player is on the last-but-one page of a chunk. Every function takes the source and returns
 * the new one with what to send and, when the page asked for is known, that page (or the error of its chunk).
 */

/** Rows on a page of the overview. */
export const GROUP_LIST_PAGE_SIZE = 20;
/** Rows of a chunk; a reply of another size is dropped. */
export const GROUP_LIST_CHUNK_ROWS = 100;
/** The longest name filter sent. */
export const GROUP_LIST_QUERY_LENGTH = 30;

const PAGES_PER_CHUNK = GROUP_LIST_CHUNK_ROWS / GROUP_LIST_PAGE_SIZE;
const STALE_AFTER_MS = 60_000;
const MAX_CACHED_CHUNKS = 3;

/** A GetGroupList to send. */
export interface GroupListRequest {
    requestId: number;
    listType: number;
    chunkIndex: number;
    query: string;
}

/** What a GroupListResult carries that the source reads. */
export interface GroupListResult {
    requestId: number;
    resultCode: number;
    listType: number;
    chunkIndex: number;
    chunkSize: number;
    query: string;
    totalResults: number;
    entries: readonly GroupListEntryData[];
}

interface GroupListChunk {
    entries: readonly GroupListEntryData[];
    syncedAt: number;
}

export interface GroupListSource {
    /** -1 until a list is asked. */
    listType: number;
    query: string;
    pageIndex: number;
    /** -1 while unknown. */
    totalResults: number;
    /** Request ids keep counting across invalidations, so an old reply never matches a new request. */
    lastRequestId: number;
    chunks: Readonly<Record<number, GroupListChunk>>;
    /** Request id -> chunk index of the requests in flight. */
    requests: Readonly<Record<number, number>>;
}

export interface GroupListPage {
    entries: GroupListEntryData[];
    pageIndex: number;
    totalResults: number;
}

export interface GroupListStep {
    source: GroupListSource;
    send: GroupListRequest[];
    /** The page asked for, when its chunk is known. */
    page: GroupListPage | null;
    /** groups.result code of the chunk of the page asked for, when it failed. */
    error: number | null;
}

/** The overview's name filter: trimmed, at most 30 characters. */
export const normalizeGroupListQuery = (text: string): string => text.trim().slice(0, GROUP_LIST_QUERY_LENGTH);

/** Pages of a list of `totalResults` rows; at least one. */
export const getGroupListPageCount = (totalResults: number): number => Math.max(1, Math.ceil(totalResults / GROUP_LIST_PAGE_SIZE));

export const createGroupListSource = (): GroupListSource => ({
    listType: -1,
    query: '',
    pageIndex: 0,
    totalResults: -1,
    lastRequestId: 0,
    chunks: {},
    requests: {}
});

/** Forgets every chunk and every request in flight (their replies are then ignored). */
export const invalidateGroupListSource = (source: GroupListSource): GroupListSource => ({ ...source, totalResults: -1, chunks: {}, requests: {} });

interface Working {
    source: GroupListSource;
    send: GroupListRequest[];
    page: GroupListPage | null;
    error: number | null;
}

const chunkOf = (pageIndex: number): number => Math.floor(pageIndex / PAGES_PER_CHUNK);

const isStale = (chunk: GroupListChunk, now: number): boolean => now - chunk.syncedAt > STALE_AFTER_MS;

const deliver = (work: Working, chunk: GroupListChunk): void => {
    const from = (work.source.pageIndex % PAGES_PER_CHUNK) * GROUP_LIST_PAGE_SIZE;

    work.page = {
        entries: chunk.entries.slice(from, from + GROUP_LIST_PAGE_SIZE),
        pageIndex: work.source.pageIndex,
        totalResults: work.source.totalResults
    };
};

const synchronizeChunk = (work: Working, chunkIndex: number): void => {
    const { source } = work;

    if (Object.values(source.requests).includes(chunkIndex)) return;

    if (source.totalResults >= 0 && chunkIndex > 0 && chunkIndex * GROUP_LIST_CHUNK_ROWS >= source.totalResults) return;

    const requestId = source.lastRequestId + 1;

    work.source = { ...source, lastRequestId: requestId, requests: { ...source.requests, [requestId]: chunkIndex } };
    work.send.push({ requestId, listType: source.listType, chunkIndex, query: source.query });
};

const prefetchNextChunk = (work: Working, now: number): void => {
    const { source } = work;
    const chunkIndex = chunkOf(source.pageIndex);
    const pagesLeft = (chunkIndex + 1) * PAGES_PER_CHUNK - 1 - source.pageIndex;

    if (pagesLeft > 1 || source.totalResults < 0 || (chunkIndex + 1) * GROUP_LIST_CHUNK_ROWS >= source.totalResults) return;

    const next = source.chunks[chunkIndex + 1];

    if (!next || isStale(next, now)) synchronizeChunk(work, chunkIndex + 1);
};

const trimCache = (work: Working): void => {
    const indexes = Object.keys(work.source.chunks).map(Number);

    if (indexes.length <= MAX_CACHED_CHUNKS) return;

    const current = chunkOf(work.source.pageIndex);
    let farthest = -1;
    let distance = -1;

    for (const index of indexes) {
        if (Math.abs(index - current) > distance) {
            distance = Math.abs(index - current);
            farthest = index;
        }
    }

    const chunks = { ...work.source.chunks };

    delete chunks[farthest];
    work.source = { ...work.source, chunks };
};

/** Asks a page of a list: delivers it from the cache when it can, and asks its chunk when it is missing or stale. */
export const requestGroupListPage = (current: GroupListSource, listType: number, query: string, pageIndex: number, now: number): GroupListStep => {
    let source = current;

    if (listType !== source.listType || query !== source.query) source = { ...invalidateGroupListSource(source), listType, query };

    const work: Working = { source: { ...source, pageIndex: Math.max(0, pageIndex) }, send: [], page: null, error: null };
    const chunk = work.source.chunks[chunkOf(work.source.pageIndex)];

    if (chunk) deliver(work, chunk);

    if (!chunk || isStale(chunk, now)) synchronizeChunk(work, chunkOf(work.source.pageIndex));

    prefetchNextChunk(work, now);

    return work;
};

/** A GroupListResult: ignored unless it answers a request in flight of the current list and filter. */
export const receiveGroupListResult = (current: GroupListSource, result: GroupListResult, now: number): GroupListStep => {
    const work: Working = { source: current, send: [], page: null, error: null };
    const chunkIndex = current.requests[result.requestId];

    if (chunkIndex === undefined) return work;

    const requests = { ...current.requests };

    delete requests[result.requestId];
    work.source = { ...current, requests };

    if (result.listType !== current.listType || result.query.toLowerCase() !== current.query.toLowerCase()) return work;

    if (result.resultCode !== 0) {
        if (chunkIndex === chunkOf(current.pageIndex)) work.error = result.resultCode;

        return work;
    }

    if (result.chunkSize !== GROUP_LIST_CHUNK_ROWS) return work;

    const chunks = current.totalResults !== result.totalResults ? {} : current.chunks;
    const totalResults = result.totalResults;
    const pageIndex = Math.min(current.pageIndex, Math.max(0, Math.ceil(totalResults / GROUP_LIST_PAGE_SIZE) - 1));
    const chunk: GroupListChunk = { entries: [...result.entries], syncedAt: now };

    work.source = { ...work.source, totalResults, pageIndex, chunks: { ...chunks, [result.chunkIndex]: chunk } };

    if (result.chunkIndex === chunkOf(pageIndex)) deliver(work, chunk);
    else if (!work.source.chunks[chunkOf(pageIndex)]) synchronizeChunk(work, chunkOf(pageIndex));

    trimCache(work);
    prefetchNextChunk(work, now);

    return work;
};
