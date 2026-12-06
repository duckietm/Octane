import { createOctaneStore } from '../../../../state/createOctaneStore';

interface TeleportRelinkStore {
    /** The teleport being relinked, -1 while the window is closed. */
    sourceId: number;
    open: (sourceId: number) => void;
    close: () => void;
}

const useTeleportRelinkStore = createOctaneStore<TeleportRelinkStore>()((set) => ({
    sourceId: -1,
    open: (sourceId) => set({ sourceId }),
    close: () => set({ sourceId: -1 })
}));

/** Opens and closes the teleport relink window, from the furni infostand. */
export const useTeleportRelinkWidget = () => {
    const sourceId = useTeleportRelinkStore((state) => state.sourceId);
    const open = useTeleportRelinkStore((state) => state.open);
    const close = useTeleportRelinkStore((state) => state.close);

    return { sourceId, open, close };
};
