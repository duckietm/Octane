import { createOctaneStore } from '@/state/createOctaneStore';

/** How many plays of the current room the activity tab remembers. */
export const SOUNDBOARD_ACTIVITY_LIMIT = 30;

export interface SoundboardActivityEntry {
    key: number;
    at: number;
    userId: number;
    username: string;
    soundId: number;
    soundName: string;
}

interface SoundboardActivityState {
    entries: SoundboardActivityEntry[];
    nextKey: number;
    push: (entry: Omit<SoundboardActivityEntry, 'key'>) => void;
    clear: () => void;
}

/** Who played what in this room, newest first. Unlike the side feed it does not fade out; it is cleared on leaving the room. */
export const useSoundboardActivityStore = createOctaneStore<SoundboardActivityState>()((set) => ({
    entries: [],
    nextKey: 1,
    push: (entry) =>
        set((state) => ({
            entries: [{ ...entry, key: state.nextKey }, ...state.entries].slice(0, SOUNDBOARD_ACTIVITY_LIMIT),
            nextKey: state.nextKey + 1
        })),
    clear: () => set({ entries: [] })
}));
