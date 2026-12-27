import type { Triggerable } from '@octane/renderer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { WiredFurniType, WiredSelectionVisualizer } from '../../api';

/** AIR's two furni pick lists of one box: the first picks (source 100) and the second picks (source 101). */
export type WiredPickListName = 'primary' | 'secondary';

/** What the hook needs of the open box, as `useWired` holds it. */
interface IWiredDualPicksBox {
    trigger: Triggerable | null;
    furniIds: number[];
    setFurniIds: (ids: number[]) => void;
    setFurniIds2: (ids: number[]) => void;
    setAllowsFurni: (option: number) => void;
}

/**
 * Dual furni picking of an editor: which list room clicks go into, both lists with their tints, and the save of both.
 * A list is only editable while something in the box reads it (`primaryEnabled` / `secondaryEnabled`).
 */
export const useWiredDualPicks = (box: IWiredDualPicksBox, primaryEnabled: boolean, secondaryEnabled: boolean) => {
    const { trigger, furniIds, setFurniIds, setFurniIds2, setAllowsFurni } = box;
    const [active, setActive] = useState<WiredPickListName>('primary');
    const [primaryIds, setPrimaryIds] = useState<number[]>([]);
    const [secondaryIds, setSecondaryIds] = useState<number[]>([]);
    const highlightedIds = useRef<number[]>([]);

    const activate = useCallback(
        (next: WiredPickListName) => {
            if (!(next === 'primary' ? primaryEnabled : secondaryEnabled)) return;

            const nextPrimaryIds = active === 'primary' ? [...furniIds] : [...primaryIds];
            const nextSecondaryIds = active === 'secondary' ? [...furniIds] : [...secondaryIds];

            setPrimaryIds(nextPrimaryIds);
            setSecondaryIds(nextSecondaryIds);
            setActive(next);
            setFurniIds([...(next === 'primary' ? nextPrimaryIds : nextSecondaryIds)]);
        },
        [active, furniIds, primaryEnabled, primaryIds, secondaryEnabled, secondaryIds, setFurniIds]
    );

    useEffect(() => {
        if (!trigger) return;

        const nextPrimaryIds = [...(trigger.selectedItems ?? [])];

        setPrimaryIds(nextPrimaryIds);
        setSecondaryIds([...(trigger.selectedItems2 ?? [])]);
        setActive('primary');
        setFurniIds([...nextPrimaryIds]);
    }, [trigger, setFurniIds]);

    useEffect(() => {
        if (active === 'primary') setPrimaryIds(furniIds);
        else setSecondaryIds(furniIds);
    }, [furniIds, active]);

    useEffect(() => {
        highlightedIds.current = WiredSelectionVisualizer.showPickLists(highlightedIds.current, primaryIds, secondaryIds);
    }, [primaryIds, secondaryIds]);

    useEffect(() => WiredSelectionVisualizer.setEditingPickList(active === 'secondary' ? 2 : 1), [active]);

    useEffect(() => {
        if (active === 'primary' && !primaryEnabled && secondaryEnabled) {
            activate('secondary');
            return;
        }

        if (active === 'secondary' && !secondaryEnabled && primaryEnabled) {
            activate('primary');
            return;
        }

        const editable = active === 'primary' ? primaryEnabled : secondaryEnabled;

        setAllowsFurni(editable ? WiredFurniType.STUFF_SELECTION_OPTION_BY_ID : WiredFurniType.STUFF_SELECTION_OPTION_NONE);
    }, [active, activate, primaryEnabled, secondaryEnabled, setAllowsFurni]);

    useEffect(() => {
        return () => {
            WiredSelectionVisualizer.setEditingPickList(1);
            highlightedIds.current = WiredSelectionVisualizer.showPickLists(highlightedIds.current, [], []);
        };
    }, []);

    /** Hands both lists to the save: the first picks as the box's furni, the second ones while something reads them (`keepSecondary`). */
    const commit = (keepSecondary = secondaryEnabled) => {
        const nextPrimaryIds = active === 'primary' ? [...furniIds] : [...primaryIds];
        const nextSecondaryIds = active === 'secondary' ? [...furniIds] : [...secondaryIds];

        setPrimaryIds(nextPrimaryIds);
        setSecondaryIds(nextSecondaryIds);

        if (active === 'secondary') {
            setActive('primary');
            setFurniIds([...nextPrimaryIds]);
        }

        setFurniIds2(keepSecondary ? nextSecondaryIds.filter((id) => id > 0) : []);
    };

    return { active, primaryIds, secondaryIds, activate, commit };
};
