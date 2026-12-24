import { createOctaneStore } from './createOctaneStore';

interface InventoryFilterState {
    values: Record<string, string>;
    setValue: (key: string, value: string) => void;
}

/** The searches and filters of the inventory's tabs. As in AIR each tab keeps its own while another tab is open. */
export const useInventoryFilterStore = createOctaneStore<InventoryFilterState>()((set) => ({
    values: {},
    setValue: (key, value) => set((state) => ({ values: { ...state.values, [key]: value } }))
}));
