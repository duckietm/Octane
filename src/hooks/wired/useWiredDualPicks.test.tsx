import type { Triggerable } from '@octane/renderer';
import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api', () => ({
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0, STUFF_SELECTION_OPTION_BY_ID: 1 },
    WiredSelectionVisualizer: { setEditingPickList: vi.fn(), showPickLists: vi.fn(() => []) }
}));

import { WiredSelectionVisualizer } from '../../api';
import { useWiredDualPicks } from './useWiredDualPicks';
import { useWiredReferenceHolder } from './useWiredReferenceHolder';

const definition = (fields: Partial<Triggerable>) => fields as Triggerable;
const setFurniIds2 = vi.fn();
const setAllowsFurni = vi.fn();

const renderPicks = (trigger: Triggerable, enabled: { primary: boolean; secondary: boolean }) =>
    renderHook(
        ({ primary, secondary }) => {
            const [furniIds, setFurniIds] = useState<number[]>([]);
            const picks = useWiredDualPicks({ trigger, furniIds, setFurniIds, setFurniIds2, setAllowsFurni }, primary, secondary);

            return { furniIds, setFurniIds, picks };
        },
        { initialProps: enabled }
    );

describe('useWiredDualPicks', () => {
    beforeEach(() => {
        setFurniIds2.mockClear();
        setAllowsFurni.mockClear();
    });

    it('edits one list at a time and commits both', () => {
        const { result } = renderPicks(definition({ selectedItems: [1], selectedItems2: [2] }), { primary: true, secondary: true });

        expect(result.current.furniIds).toEqual([1]);

        act(() => result.current.picks.activate('secondary'));
        expect(result.current.furniIds).toEqual([2]);
        expect(WiredSelectionVisualizer.setEditingPickList).toHaveBeenLastCalledWith(2);

        act(() => result.current.setFurniIds([2, 3, -4]));
        act(() => result.current.picks.commit());

        expect(setFurniIds2).toHaveBeenLastCalledWith([2, 3]);
        expect(result.current.furniIds).toEqual([1]);
        expect(result.current.picks.active).toBe('primary');
    });

    it('moves to the list that is still read, and picks nothing when none is', () => {
        const { result, rerender } = renderPicks(definition({ selectedItems: [1], selectedItems2: [2] }), { primary: false, secondary: true });

        expect(result.current.picks.active).toBe('secondary');
        expect(setAllowsFurni).toHaveBeenLastCalledWith(1);

        rerender({ primary: false, secondary: false });
        expect(setAllowsFurni).toHaveBeenLastCalledWith(0);

        act(() => result.current.picks.commit());
        expect(setFurniIds2).toHaveBeenLastCalledWith([]);
    });
});

describe('useWiredReferenceHolder', () => {
    it('reads its own two slots and keeps a source per holder type', () => {
        const trigger = definition({ furniSourceTypes: [100, 201], userSourceTypes: [0] });
        const { result } = renderHook(() => useWiredReferenceHolder(trigger, 1, 1));

        expect(result.current).toMatchObject({ furniSource: 201, userSource: 200 });

        act(() => result.current.onUserSourceChange(0));
        expect(result.current).toMatchObject({ furniSource: 201, userSource: 0 });
    });
});
