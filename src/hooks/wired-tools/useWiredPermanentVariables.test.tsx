/* @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    sent: [] as unknown[][]
}));

vi.mock('@octane/renderer', () => ({
    WiredUserPermanentVariablesListEvent: class {},
    WiredPermanentVariablesRequestComposer: class {
        constructor(...args: unknown[]) {
            mocks.sent.push(['request', ...args]);
        }
    },
    WiredPermanentVariableSetComposer: class {
        constructor(...args: unknown[]) {
            mocks.sent.push(['set', ...args]);
        }
    }
}));

vi.mock('../../api', () => ({ SendMessageComposer: vi.fn() }));

vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.handlers.set(type, handler)
}));

import { WiredUserPermanentVariablesListEvent } from '@octane/renderer';
import { useWiredPermanentVariables } from './useWiredPermanentVariables';

const list = (entityId: number, variables: { variableId: string; value: number }[]) => ({
    getParser: () => ({ entityType: 1, entityId, entityName: 'Test 1', entityFigure: 'hr-1', ownerId: 0, ownerName: '', variables })
});

describe('useWiredPermanentVariables', () => {
    beforeEach(() => {
        mocks.sent.length = 0;
    });

    it('asks for the holder it is given and for nobody without one', () => {
        const { rerender } = renderHook(({ key }) => useWiredPermanentVariables(key), { initialProps: { key: null as number | null } });

        expect(mocks.sent).toEqual([]);

        rerender({ key: 7 });
        expect(mocks.sent).toEqual([['request', 1, 7]]);
    });

    it('keeps only the answer for its holder and drops it when the holder changes', () => {
        const { result, rerender } = renderHook(({ key }) => useWiredPermanentVariables(key), { initialProps: { key: 7 as number | null } });

        expect(result.current.holder).toBeNull();

        act(() => mocks.handlers.get(WiredUserPermanentVariablesListEvent)?.(list(8, [{ variableId: 'user:10', value: 1 }])));
        expect(result.current.holder).toBeNull();

        act(() => mocks.handlers.get(WiredUserPermanentVariablesListEvent)?.(list(7, [{ variableId: 'user:10', value: 5 }])));
        expect(result.current.holder?.variables).toEqual([{ variableId: 'user:10', value: 5 }]);
        expect(result.current.holder?.figure).toBe('hr-1');

        rerender({ key: 9 });
        expect(result.current.holder).toBeNull();
    });

    it('sends changes with the official actions', () => {
        const { result } = renderHook(() => useWiredPermanentVariables(7));

        mocks.sent.length = 0;
        act(() => result.current.change('user:10', 4, 1));
        act(() => result.current.change('user:10', 0, 2));
        act(() => result.current.change('', 1, 1));
        act(() => result.current.refresh());

        expect(mocks.sent).toEqual([
            ['set', 1, 7, 'user:10', 4, 1],
            ['set', 1, 7, 'user:10', 0, 2],
            ['request', 1, 7]
        ]);
    });

    it('loads until the answer for its holder came', () => {
        const { result } = renderHook(() => useWiredPermanentVariables(7));

        expect(result.current.isLoading).toBe(true);

        act(() => mocks.handlers.get(WiredUserPermanentVariablesListEvent)?.(list(7, [])));
        expect(result.current.isLoading).toBe(false);
    });
});
