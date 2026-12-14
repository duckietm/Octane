import { createOctaneStore } from './createOctaneStore';

/**
 * The room's zoom as the room tools know it, for the indicator beside the purse. `scale` is the logical zoom (1 = 100%),
 * null while no room is open.
 */
interface RoomZoomIndicatorState {
    scale: number | null;
    setScale: (scale: number | null) => void;
}

export const useRoomZoomIndicatorStore = createOctaneStore<RoomZoomIndicatorState>()((set) => ({
    scale: null,
    setScale: (scale: number | null) => set((state) => (state.scale === scale ? state : { scale }))
}));
