/* @vitest-environment jsdom */
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sent = vi.hoisted(() => [] as unknown[]);

vi.mock('@octane/renderer', async () => ({
    ...(await vi.importActual<Record<string, unknown>>('@octane/renderer')),
    ModToolPreferencesComposer: class {
        args: number[];
        constructor(...args: number[]) {
            this.args = args;
        }
    }
}));
vi.mock('../../api', () => ({ SendMessageComposer: (composer: { args: unknown }) => sent.push(composer.args) }));

import { useIssueManagerStore } from './issueManagerStore';
import { useSavedHandlerPlace } from './useSavedHandlerPlace';

const hook = (enabled = true) => renderHook(({ x, height }) => useSavedHandlerPlace(enabled, x, 20, 750, height), { initialProps: { x: 10, height: 650 } });

describe('useSavedHandlerPlace', () => {
    beforeEach(() => {
        sent.length = 0;
        vi.useFakeTimers();
        useIssueManagerStore.setState({ preferences: { x: 0, y: 0, width: 0, height: 0 } });
    });
    afterEach(() => vi.useRealTimers());

    it('keeps a new place and size once the window is left alone', () => {
        const { rerender } = hook();

        vi.advanceTimersByTime(10_000);
        expect(sent).toEqual([]);

        rerender({ x: 40.4, height: 650 });
        vi.advanceTimersByTime(4_000);
        rerender({ x: 50.4, height: 500 });
        vi.advanceTimersByTime(4_000);
        expect(sent).toEqual([]);
        vi.advanceTimersByTime(1_000);
        expect(sent).toEqual([[50, 20, 750, 500]]);
        expect(useIssueManagerStore.getState().preferences).toEqual({ x: 50, y: 20, width: 750, height: 500 });

        rerender({ x: 50.4, height: 500 });
        vi.advanceTimersByTime(10_000);
        expect(sent).toHaveLength(1);
    });

    it('sends nothing on a phone, where the handler has no place', () => {
        const { rerender } = hook(false);

        rerender({ x: 99, height: 400 });
        vi.advanceTimersByTime(10_000);
        expect(sent).toEqual([]);
    });
});
