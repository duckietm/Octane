import { ModToolPreferencesComposer } from '@octane/renderer';
import { useEffect, useRef } from 'react';
import { SendMessageComposer } from '../../api';
import { useIssueManagerStore } from './issueManagerStore';

/** AIR IssueHandler.update: a new place or size is kept once the window has been left alone for this long. */
const SETTLE_TIME = 5000;

/** Keeps where the report handler was moved to and how large it was made, on the server too: the next one opens there. */
export const useSavedHandlerPlace = (enabled: boolean, x: number, y: number, width: number, height: number) => {
    const savedRef = useRef({ x, y, width, height });

    useEffect(() => {
        const saved = savedRef.current;

        if (!enabled || (saved.x === x && saved.y === y && saved.width === width && saved.height === height)) return;

        const timer = window.setTimeout(() => {
            const place = { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };

            savedRef.current = { x, y, width, height };
            useIssueManagerStore.setState({ preferences: place });
            SendMessageComposer(new ModToolPreferencesComposer(place.x, place.y, place.width, place.height));
        }, SETTLE_TIME);

        return () => window.clearTimeout(timer);
    }, [enabled, x, y, width, height]);
};
