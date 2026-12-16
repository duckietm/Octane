import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COLLECTIBLES_PENDING_TIMEOUT_MS, usePendingWatchdog } from './usePendingWatchdog';

describe('usePendingWatchdog', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('clears a request the server never answered', () => {
        const clear = vi.fn();

        renderHook(() => usePendingWatchdog(true, clear));
        vi.advanceTimersByTime(COLLECTIBLES_PENDING_TIMEOUT_MS - 1);
        expect(clear).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(clear).toHaveBeenCalledTimes(1);
    });

    it('does nothing once the answer arrived', () => {
        const clear = vi.fn();
        const { rerender } = renderHook(({ pending }) => usePendingWatchdog(pending, clear), { initialProps: { pending: true } });

        rerender({ pending: false });
        vi.advanceTimersByTime(COLLECTIBLES_PENDING_TIMEOUT_MS * 2);
        expect(clear).not.toHaveBeenCalled();
    });
});
