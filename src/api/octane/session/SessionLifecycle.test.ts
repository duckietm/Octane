// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPlacingItemId, isObjectMoverRequested, setObjectMoverRequested, setPlacingItemId } from '../../inventory/InventoryUtilities';
import { consumeSnowWarReturnRoom, setSnowWarReturnRoom } from '../../snowwar/snowWarReturnRoom';
import {
    clearSessionLifecycleForTests,
    getSessionUserId,
    observeSession,
    onSessionReset as register,
    resetSession,
    type SessionResetListener
} from './SessionLifecycle';

const signedIn = (userId: number) => ({ phase: 'connected', authenticated: true, userId });

const stops: (() => void)[] = [];
/** A listener of the test itself, removed again after it. */
const onSessionReset = (listener: SessionResetListener) => {
    const stop = register(listener);
    stops.push(stop);
    return stop;
};

afterEach(() => {
    stops.splice(0).forEach((stop) => {
        stop();
    });
    clearSessionLifecycleForTests();
});

describe('the session lifecycle', () => {
    it('ends the session when the connection closes for good after a player signed in', () => {
        const listener = vi.fn();
        onSessionReset(listener);

        expect(observeSession(signedIn(7))).toBeNull();
        expect(getSessionUserId()).toBe(7);

        expect(observeSession({ phase: 'disconnected', authenticated: false, userId: 7 })).toBe('ended');
        expect(listener).toHaveBeenCalledExactlyOnceWith('ended');
        expect(getSessionUserId()).toBeNull();

        // The same closed state again is no second end.
        expect(observeSession({ phase: 'failed', authenticated: false, userId: 0 })).toBeNull();
        expect(listener).toHaveBeenCalledOnce();
    });

    it('keeps the session through a reconnect of the same player', () => {
        const listener = vi.fn();
        onSessionReset(listener);

        observeSession(signedIn(7));
        observeSession({ phase: 'reconnecting', authenticated: false, userId: 7 });
        observeSession({ phase: 'reauthenticating', authenticated: false, userId: 7 });
        observeSession(signedIn(7));

        expect(listener).not.toHaveBeenCalled();
    });

    it('ends the session when another player signs in, even without a closed connection in between', () => {
        const listener = vi.fn();
        onSessionReset(listener);

        observeSession(signedIn(7));
        expect(observeSession(signedIn(9))).toBe('user-changed');
        expect(listener).toHaveBeenCalledExactlyOnceWith('user-changed');
        expect(getSessionUserId()).toBe(9);
    });

    it('does nothing before anyone signed in, and keeps going when a listener throws', () => {
        const after = vi.fn();
        onSessionReset(() => {
            throw new Error('broken module');
        });
        onSessionReset(after);
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        expect(observeSession({ phase: 'disconnected', authenticated: false, userId: 0 })).toBeNull();
        expect(after).not.toHaveBeenCalled();

        resetSession('ended');
        expect(after).toHaveBeenCalledOnce();
        expect(error).toHaveBeenCalled();
        error.mockRestore();
    });

    it('stops calling a listener that unsubscribed', () => {
        const listener = vi.fn();
        const stop = onSessionReset(listener);

        stop();
        resetSession('ended');

        expect(listener).not.toHaveBeenCalled();
    });
});

describe('modules that keep per-player state', () => {
    it('forget the SnowWar return room when the session ends', () => {
        setSnowWarReturnRoom(42);
        resetSession('ended');

        expect(consumeSnowWarReturnRoom()).toBeNull();
    });

    it('forget a furni placement in progress when the session ends', () => {
        setPlacingItemId(12);
        setObjectMoverRequested(true);
        resetSession('user-changed');

        expect(getPlacingItemId()).toBe(-1);
        expect(isObjectMoverRequested()).toBe(false);
    });

    it('keep their state while the session goes on', () => {
        setSnowWarReturnRoom(5);
        observeSession(signedIn(3));
        observeSession({ phase: 'reconnecting', authenticated: false, userId: 3 });

        expect(consumeSnowWarReturnRoom()).toBe(5);
    });
});
