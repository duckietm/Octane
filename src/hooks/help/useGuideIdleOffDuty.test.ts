/* @vitest-environment jsdom */
import { GetConfiguration } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGuideIdleOffDuty } from './useGuideIdleOffDuty';

const configure = (seconds: number) =>
    vi.mocked(GetConfiguration).mockReturnValue({
        getValue: (key: string, fallback: unknown) => (key === 'guidetool.idle.timeout' ? seconds : fallback)
    } as never);

describe('a guide who leaves the computer', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.mocked(GetConfiguration).mockReset();
    });

    it('goes off duty after the configured seconds, counted from the last thing they touched', () => {
        configure(300);
        const onIdle = vi.fn();
        renderHook(() => useGuideIdleOffDuty(true, onIdle));

        act(() => vi.advanceTimersByTime(299_000));
        act(() => window.dispatchEvent(new Event('pointermove')) as never);
        act(() => vi.advanceTimersByTime(299_000));
        expect(onIdle).not.toHaveBeenCalled();

        act(() => vi.advanceTimersByTime(2_000));
        expect(onIdle).toHaveBeenCalledTimes(1);
    });

    it('stays on duty by default and while nobody waits for a request', () => {
        const onIdle = vi.fn();
        configure(0);
        renderHook(() => useGuideIdleOffDuty(true, onIdle));
        configure(300);
        renderHook(() => useGuideIdleOffDuty(false, onIdle));

        act(() => vi.advanceTimersByTime(3_600_000));
        expect(onIdle).not.toHaveBeenCalled();
    });
});
