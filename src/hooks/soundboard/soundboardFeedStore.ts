import { createOctaneStore } from '@/state/createOctaneStore';

export const SOUNDBOARD_FEED_LIMIT = 3;
export const SOUNDBOARD_FEED_DURATION_MS = 4_500;

export interface SoundboardFeedEntry {
    key: number;
    username: string;
    userId: number;
    soundName: string;
    soundId: number;
    /** How many times in a row this person played this pad while the entry was up; 1 for a single play. */
    count: number;
}

interface SoundboardFeedState {
    entries: SoundboardFeedEntry[];
    lastPlayed: { soundId: number; at: number } | null;
    // Never reset: a dismiss timer that fires after a clear must not hit a newer entry.
    nextKey: number;
    push: (entry: Omit<SoundboardFeedEntry, 'key' | 'count'>) => number;
    dismiss: (key: number) => void;
    clear: () => void;
}

export const useSoundboardFeedStore = createOctaneStore<SoundboardFeedState>()((set, get) => ({
    entries: [],
    lastPlayed: null,
    nextKey: 1,
    push: (entry) => {
        const newest = get().entries[0];

        // The same person playing the same pad again while its entry is still up: one entry with a count, not a stack
        // of identical lines.
        if (newest && newest.userId === entry.userId && newest.soundId === entry.soundId) {
            set((state) => ({
                entries: [{ ...newest, count: newest.count + 1 }, ...state.entries.slice(1)],
                lastPlayed: { soundId: entry.soundId, at: Date.now() }
            }));

            return newest.key;
        }

        const key = get().nextKey;

        set((state) => ({
            entries: [{ ...entry, key, count: 1 }, ...state.entries].slice(0, SOUNDBOARD_FEED_LIMIT),
            lastPlayed: { soundId: entry.soundId, at: Date.now() },
            nextKey: key + 1
        }));

        return key;
    },
    dismiss: (key) => set((state) => ({ entries: state.entries.filter((entry) => entry.key !== key) })),
    clear: () => set({ entries: [], lastPlayed: null })
}));
