import { useEffect } from 'react';

/** How long a collectibles request may wait for its answer before its button is usable again. */
export const COLLECTIBLES_PENDING_TIMEOUT_MS = 15000;

/**
 * Clears a pending flag the server never answered (a dropped packet, a reconnect, a server without the handler),
 * so the button it disabled does not stay disabled until the next page load.
 */
export const usePendingWatchdog = (pending: boolean, clear: () => void, timeoutMs: number = COLLECTIBLES_PENDING_TIMEOUT_MS) => {
    useEffect(() => {
        if (!pending) return;

        const timeout = setTimeout(clear, timeoutMs);

        return () => clearTimeout(timeout);
    }, [pending, clear, timeoutMs]);
};
