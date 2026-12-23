/**
 * One place that says "this player's session is over", so every module that keeps something for the signed-in player
 * (a cache, a half-received packet list, a pending placement) forgets it at the same moment instead of each guarding
 * itself its own way (an access-token owner, a viewer id, an effect on `authenticated`).
 *
 * A session ends when the connection closes for good after the player was signed in (phase `disconnected` or `failed`;
 * a `reconnecting` that signs the same player in again is not an end), or when another player signs in in the same tab.
 * `useSessionLifecycle` (mounted once in the app) feeds the connection state and the player id to `observeSession`;
 * modules register with `onSessionReset` at import time. Nothing here imports the renderer, so tests and pure helpers
 * can use it freely.
 */

export type SessionResetReason = 'ended' | 'user-changed';

export type SessionResetListener = (reason: SessionResetReason) => void;

export interface SessionObservation {
    /** The connection phase (`disconnected`, `connecting`, ..., `connected`, `reconnecting`, ..., `failed`). */
    phase: string;
    authenticated: boolean;
    /** The signed-in player's id, 0 or less while unknown. */
    userId: number;
}

const listeners = new Set<SessionResetListener>();
const startListeners = new Set<(userId: number) => void>();

let sessionUserId: number | null = null;

/** Calls `listener` whenever a player's session ends; returns the function that stops it. */
export const onSessionReset = (listener: SessionResetListener): (() => void) => {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
};

/** Calls `listener` with the player's id whenever a player signs in, after the reset of the player before. */
export const onSessionStart = (listener: (userId: number) => void): (() => void) => {
    startListeners.add(listener);

    return () => {
        startListeners.delete(listener);
    };
};

const startSession = (userId: number): void => {
    for (const listener of [...startListeners]) {
        try {
            listener(userId);
        } catch (error) {
            console.error('[octane] session start listener failed', error);
        }
    }
};

/** Tells every registered module that the session is over. A listener that throws does not stop the others. */
export const resetSession = (reason: SessionResetReason): void => {
    for (const listener of [...listeners]) {
        try {
            listener(reason);
        } catch (error) {
            console.error('[octane] session reset listener failed', error);
        }
    }
};

const ENDED_PHASES = new Set(['disconnected', 'failed']);

/**
 * Looks at the latest connection state and player id and ends the session when it is over. Returns the reason it
 * ended for, or null. Calling it again with the same state does nothing.
 */
export const observeSession = (state: SessionObservation): SessionResetReason | null => {
    if (state.authenticated && state.userId > 0) {
        const previous = sessionUserId;

        sessionUserId = state.userId;

        if (previous === state.userId) return null;
        if (previous !== null) resetSession('user-changed');

        startSession(state.userId);

        return previous !== null ? 'user-changed' : null;
    }

    if (!state.authenticated && ENDED_PHASES.has(state.phase) && sessionUserId !== null) {
        sessionUserId = null;
        resetSession('ended');

        return 'ended';
    }

    return null;
};

/** The player the current session belongs to, or null between sessions. */
export const getSessionUserId = (): number | null => sessionUserId;

/** Tests only: forget the tracked player (listeners stay: modules register once, at import). */
export const clearSessionLifecycleForTests = (): void => {
    sessionUserId = null;
};
