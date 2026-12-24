import { useCallback } from 'react';
import { useInventoryFilterStore } from '../../state/inventoryFilterStore';

/** One search or filter of an inventory tab, kept while another tab is open. */
export const useInventoryFilter = (key: string, initial: string): [string, (value: string) => void] => {
    const value = useInventoryFilterStore((state) => state.values[key]) ?? initial;
    const setValue = useCallback((next: string) => useInventoryFilterStore.getState().setValue(key, next), [key]);

    return [value, setValue];
};
