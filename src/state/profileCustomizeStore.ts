import { createOctaneStore } from './createOctaneStore';

/**
 * A request to open the profile customiser from outside the profile window (the infostand's edit button). The own
 * profile is asked for at the same time; the profile window takes the request when it arrives and opens the customiser.
 */
interface ProfileCustomizeState {
    pending: boolean;
    request: () => void;
    /** Clears the request and says whether there was one. */
    take: () => boolean;
    /** Profile answers still to come for saved customisations: a refresh of what is shown, not a new request. */
    refreshes: number;
    expectRefresh: () => void;
    /** Uses up one expected refresh and says whether there was one. */
    takeRefresh: () => boolean;
}

export const useProfileCustomizeStore = createOctaneStore<ProfileCustomizeState>()((set, get) => ({
    pending: false,
    request: () => set({ pending: true }),
    take: () => {
        if (!get().pending) return false;

        set({ pending: false });

        return true;
    },
    refreshes: 0,
    expectRefresh: () => set({ refreshes: get().refreshes + 1 }),
    takeRefresh: () => {
        if (get().refreshes <= 0) return false;

        set({ refreshes: get().refreshes - 1 });

        return true;
    }
}));
