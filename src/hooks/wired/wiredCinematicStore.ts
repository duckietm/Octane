import { onSessionReset } from '../../api/octane/session/SessionLifecycle';
import {
    applyCinematicOperations,
    type CinematicSpeakerCheck,
    cinematicDarknessFrame,
    cinematicObjectRemoved,
    type ICinematicApplyResult,
    type ICinematicOperation,
    type ICinematicState,
    INITIAL_CINEMATIC_STATE,
    isCinematicChatHidden,
    isCinematicRoomSpeechHidden,
    liveCinematicFx
} from '../../api/wired/WiredCinematic';
import { createOctaneStore } from '../../state/createOctaneStore';

export interface WiredCinematicState extends ICinematicState {
    /** The room the state belongs to, -1 for none. */
    roomId: number;
    /** Operations that came while the room view did not exist yet (AIR queues them until initializeView). */
    queue: ICinematicOperation[];
}

export type WiredCinematicActions = {
    /**
     * Operations of the 848 packet for the current room. Without a room view they wait in the queue; otherwise they are
     * applied in order and the engine calls / 1992s are handed back to run.
     */
    receive(
        roomId: number,
        operations: readonly ICinematicOperation[],
        viewReady: boolean,
        now: number,
        speakerExists?: CinematicSpeakerCheck
    ): ICinematicApplyResult | null;
    /** The room view exists: the queued operations are applied. */
    flush(now: number, speakerExists?: CinematicSpeakerCheck): ICinematicApplyResult | null;
    /**
     * A bubble ends by Next, timeout or cancel: removed, and its speech id returned once (null when it already went,
     * was replaced or closed). `generation` keeps a timer of a replaced bubble from ending its successor.
     */
    completeSpeech(key: string, generation: number): number | null;
    /** A room object went away: its bubble is cancelled, a darkness aimed at it lights nothing. */
    objectRemoved(category: number, objectId: number): ICinematicApplyResult;
    /** Drops fx and darkness that have finished showing. */
    prune(now: number): void;
    reset(): void;
};

const INITIAL: WiredCinematicState = { ...INITIAL_CINEMATIC_STATE, roomId: -1, queue: [] };

const pickState = (state: WiredCinematicState): ICinematicState => ({
    controlled: state.controlled,
    control: state.control,
    fx: state.fx,
    darkness: state.darkness,
    speeches: state.speeches,
    speechGeneration: state.speechGeneration
});

export const useWiredCinematicStore = createOctaneStore<WiredCinematicState & WiredCinematicActions>()((set, get) => ({
    ...INITIAL,

    receive: (roomId, operations, viewReady, now, speakerExists) => {
        let current = get();

        // Another room's state is gone with its room.
        if (current.roomId !== roomId) {
            set({ ...INITIAL, roomId });
            current = get();
        }

        if (!viewReady || current.queue.length) {
            set({ queue: [...current.queue, ...operations] });

            return null;
        }

        const result = applyCinematicOperations(pickState(current), operations, now, speakerExists ?? null);

        set(result.state);

        return result;
    },

    flush: (now, speakerExists) => {
        const current = get();

        if (!current.queue.length) return null;

        const result = applyCinematicOperations(pickState(current), current.queue, now, speakerExists ?? null);

        set({ ...result.state, queue: [] });

        return result;
    },

    completeSpeech: (key, generation) => {
        const speech = get().speeches.find((entry) => entry.key === key && entry.generation === generation);

        if (!speech) return null;

        set({ speeches: get().speeches.filter((entry) => entry !== speech) });

        return speech.speechId;
    },

    objectRemoved: (category, objectId) => {
        const before = pickState(get());
        const result = cinematicObjectRemoved(before, category, objectId);

        if (result.state !== before) set(result.state);

        return result;
    },

    prune: (now) => {
        const state = get();
        const fx = liveCinematicFx(state.fx, now);
        const darknessDone = !!state.darkness && cinematicDarknessFrame(state.darkness, now).done;

        if (fx.length === state.fx.length && !darknessDone) return;

        set({ fx, darkness: darknessDone ? null : state.darkness });
    },

    reset: () => set({ ...INITIAL })
}));

export const selectCinematicChatHidden = (state: WiredCinematicState): boolean => isCinematicChatHidden(state);

export const selectCinematicRoomSpeechHidden = (state: WiredCinematicState): boolean => isCinematicRoomSpeechHidden(state);

export const selectCinematicControlled = (state: WiredCinematicState): boolean => state.controlled;

/** Walking is blocked while the camera is controlled without op 76 param 0 (the room engine blocks clicks itself). */
export const isCinematicWalkBlocked = (state: WiredCinematicState): boolean => state.controlled && !state.control?.allowWalking;

onSessionReset(() => useWiredCinematicStore.getState().reset());
