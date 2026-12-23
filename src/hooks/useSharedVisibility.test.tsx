/* @vitest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSharedVisibility } from './useSharedVisibility';

describe('useSharedVisibility', () => {
    it('hides again after a user swapped its id for a new one in one turn', () => {
        const { result } = renderHook(() => useSharedVisibility());
        let id = -1;

        act(() => {
            id = result.current.activate();
        });
        act(() => {
            result.current.deactivate(id);
            id = result.current.activate();
        });
        expect(result.current.isVisible).toBe(true);

        act(() => result.current.deactivate(id));

        expect(result.current.isVisible).toBe(false);
    });

    it('stays visible while another user still shows it', () => {
        const { result } = renderHook(() => useSharedVisibility());
        const ids: number[] = [];

        act(() => {
            ids.push(result.current.activate(), result.current.activate());
        });
        act(() => result.current.deactivate(ids[0]));
        expect(result.current.isVisible).toBe(true);

        act(() => result.current.deactivate(ids[1]));
        expect(result.current.isVisible).toBe(false);
    });
});
