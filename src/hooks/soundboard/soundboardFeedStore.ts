import { createOctaneStore } from '@/state/createOctaneStore';

/** The pad somebody in the room played last, so the panel can light it up. Who played what is told in room chat. */
interface SoundboardFeedState {
    lastPlayed: { soundId: number; at: number } | null;
    push: (play: { soundId: number }) => void;
    clear: () => void;
}

export const useSoundboardFeedStore = createOctaneStore<SoundboardFeedState>()((set) => ({
    lastPlayed: null,
    push: ({ soundId }) => set({ lastPlayed: { soundId, at: Date.now() } }),
    clear: () => set({ lastPlayed: null })
}));
