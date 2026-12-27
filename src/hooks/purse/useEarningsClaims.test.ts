/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { sent } = vi.hoisted(() => ({ sent: [] as string[] }));

vi.mock('@octane/renderer', () => ({
    ClaimAllEarningsRewardsComposer: class {
        key = '*';
    },
    ClaimEarningsRewardComposer: class {
        constructor(public key: string) {}
    }
}));
vi.mock('../../api', () => ({ SendMessageComposer: (composer: { key: string }) => sent.push(composer.key) }));

import { resetSession } from '../../api/octane/session/SessionLifecycle';
import { ALL_EARNINGS, CLAIM_TIMEOUT_MS, useEarningsClaims } from './useEarningsClaims';

describe('useEarningsClaims', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        sent.length = 0;
    });
    afterEach(() => vi.useRealTimers());

    it('queues quick claims and sends the next one only when the server takes it', () => {
        const { result } = renderHook(() => useEarningsClaims());

        act(() => {
            result.current.claim('daily_gift');
            result.current.claim('games');
            result.current.claim('games');
        });
        expect(sent).toEqual(['daily_gift']);
        expect([...result.current.pending]).toEqual(['daily_gift', 'games']);

        act(() => result.current.answered(['daily_gift']));
        expect([...result.current.pending]).toEqual(['games']);

        act(() => vi.advanceTimersByTime(999));
        expect(sent).toEqual(['daily_gift']);
        act(() => vi.advanceTimersByTime(200));
        expect(sent).toEqual(['daily_gift', 'games']);
    });

    it('unlocks only the row that was answered', () => {
        const { result } = renderHook(() => useEarningsClaims());

        act(() => result.current.claim('games'));
        act(() => result.current.answered(['daily_gift']));

        expect(result.current.pending.has('games')).toBe(true);
    });

    it('waits longer after claiming everything', () => {
        const { result } = renderHook(() => useEarningsClaims());

        act(() => result.current.claim(ALL_EARNINGS));
        act(() => result.current.answered(['daily_gift', 'games']));
        expect(result.current.pending.size).toBe(0);

        act(() => result.current.claim('games'));
        act(() => vi.advanceTimersByTime(3000));
        expect(sent).toEqual([ALL_EARNINGS]);
        act(() => vi.advanceTimersByTime(200));
        expect(sent).toEqual([ALL_EARNINGS, 'games']);
    });

    it('gives up a claim that is never answered and goes on with the next', () => {
        const { result } = renderHook(() => useEarningsClaims());

        act(() => {
            result.current.claim('daily_gift');
            result.current.claim('games');
        });
        act(() => vi.advanceTimersByTime(CLAIM_TIMEOUT_MS));

        expect([...result.current.pending]).toEqual(['games']);
        expect(sent).toEqual(['daily_gift', 'games']);
    });

    it('forgets its claims when the session ends or the window goes away', () => {
        const { result, unmount } = renderHook(() => useEarningsClaims());

        act(() => {
            result.current.claim('daily_gift');
            result.current.claim('games');
        });
        act(() => resetSession('ended'));
        expect(result.current.pending.size).toBe(0);
        expect(vi.getTimerCount()).toBe(0);

        act(() => result.current.claim('games'));
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });
});
