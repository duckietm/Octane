import type { Triggerable } from '@octane/renderer';
import { useEffect, useState } from 'react';

const SOURCE_SELECTOR = 200;

/**
 * The holder an amount's variable is read on (AIR's merged source "Variable reference"): one furni and one user source
 * slot of the box. Each holder type keeps its own source, so switching the type back finds the choice made before.
 */
export const useWiredReferenceHolder = (trigger: Triggerable | null, furniSlot: number, userSlot: number, fallback = SOURCE_SELECTOR) => {
    const [furniSource, setFurniSource] = useState(fallback);
    const [userSource, setUserSource] = useState(fallback);

    useEffect(() => {
        if (!trigger) return;

        setFurniSource(trigger.furniSourceTypes?.[furniSlot] ?? fallback);
        setUserSource(trigger.userSourceTypes?.[userSlot] ?? fallback);
    }, [trigger, furniSlot, userSlot, fallback]);

    return { furniSource, userSource, onFurniSourceChange: setFurniSource, onUserSourceChange: setUserSource };
};
