import { GetConfiguration, GetSessionDataManager, type IConfigurationManager, type SessionDataManager } from '@octane/renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    BADGE_LEADERBOARD_STALE_MS,
    fetchBadgeLeaderboard,
    fetchBadgeLeaderboardEntries,
    getCachedBadgeLeaderboard,
    isBadgeLeaderboardStale,
    resetBadgeLeaderboardCache
} from './BadgeLeaderboardApi';

const reply = (viewerUserId: number) => new Response(JSON.stringify({ viewerUserId, badgeStats: [] }), { status: 200 });

describe('badge leaderboard cache', () => {
    let viewer = 1;
    const nativeFetch = globalThis.fetch;

    beforeEach(() => {
        viewer = 1;
        resetBadgeLeaderboardCache();
        vi.mocked(GetSessionDataManager).mockImplementation(() => ({ userId: viewer }) as unknown as SessionDataManager);
        vi.mocked(GetConfiguration).mockImplementation(
            () => ({ getValue: (_key: string, fallback: string) => fallback, interpolate: (value: string) => value }) as unknown as IConfigurationManager
        );
    });

    afterEach(() => {
        globalThis.fetch = nativeFetch;
    });

    it('loads again for another account instead of showing the first one its data', async () => {
        globalThis.fetch = vi.fn(async () => reply(viewer)) as typeof fetch;

        expect((await fetchBadgeLeaderboard()).viewerUserId).toBe(1);
        expect((await fetchBadgeLeaderboard()).viewerUserId).toBe(1);
        expect(globalThis.fetch).toHaveBeenCalledTimes(1);

        viewer = 2;
        expect((await fetchBadgeLeaderboard()).viewerUserId).toBe(2);
        expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    });

    it('does not keep a reply that arrives after the account changed', async () => {
        let release: (value: Response) => void = () => {};
        globalThis.fetch = vi.fn(() => new Promise<Response>((resolve) => (release = resolve))) as typeof fetch;

        const first = fetchBadgeLeaderboard();
        resetBadgeLeaderboardCache();
        release(reply(1));
        await first;

        expect(getCachedBadgeLeaderboard()).toBeNull();
    });

    it('asks again after a minute, only for a caller that names the limit', async () => {
        const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
        globalThis.fetch = vi.fn(async () => reply(viewer)) as typeof fetch;

        try {
            const first = await fetchBadgeLeaderboard();
            now.mockReturnValue(1_000_000 + BADGE_LEADERBOARD_STALE_MS - 1);
            expect(isBadgeLeaderboardStale(first)).toBe(false);
            await fetchBadgeLeaderboard(false, BADGE_LEADERBOARD_STALE_MS);
            expect(globalThis.fetch).toHaveBeenCalledTimes(1);

            now.mockReturnValue(1_000_000 + BADGE_LEADERBOARD_STALE_MS);
            expect(isBadgeLeaderboardStale(first)).toBe(true);
            await fetchBadgeLeaderboard();
            expect(globalThis.fetch).toHaveBeenCalledTimes(1);
            await fetchBadgeLeaderboard(false, BADGE_LEADERBOARD_STALE_MS);
            expect(globalThis.fetch).toHaveBeenCalledTimes(2);
        } finally {
            now.mockRestore();
        }
    });

    it('asks for one board from a place on', async () => {
        const entries = [{ userId: 7, username: 'user7', figure: '', score: 3, rank: 101 }];
        const request = vi.fn(async (_url: string) => new Response(JSON.stringify({ entries }), { status: 200 }));
        globalThis.fetch = request as unknown as typeof fetch;

        expect(await fetchBadgeLeaderboardEntries('rare', 100)).toEqual(entries);
        expect(request.mock.calls[0][0]).toMatch(/\?board=rare&offset=100$/);
    });
});
