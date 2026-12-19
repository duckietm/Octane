import { type ClubOfferData, GetClubOffersMessageComposer, HabboClubOffersMessageEvent } from '@octane/renderer';
import { useEffect } from 'react';
import { SendMessageComposer } from '../../api';
import { onSessionReset } from '../../api/octane/session/SessionLifecycle';
import { useMessageEventState } from '../events';

// The last offers of each window, shown while a fresh answer is on its way. Their expiry dates follow the
// player's membership, so the page asks again every time it opens instead of reusing them for good (a month bought
// still showed the old dates), and the next player in the tab never sees them.
const offersCache = new Map<number, ClubOfferData[]>();

onSessionReset(() => offersCache.clear());

export const useClubOffers = (windowId: number, options: { enabled?: boolean } = {}): { data: ClubOfferData[] | null } => {
    const enabled = options.enabled !== false;

    const data = useMessageEventState<HabboClubOffersMessageEvent, ClubOfferData[] | null>(
        HabboClubOffersMessageEvent,
        (event) => {
            const parser = event.getParser();
            if (!parser || parser.windowId !== windowId) return offersCache.get(windowId) ?? null;

            const offers = parser.offers || [];
            offersCache.set(windowId, offers);
            return offers;
        },
        () => offersCache.get(windowId) ?? null
    );

    useEffect(() => {
        if (!enabled) return;

        SendMessageComposer(new GetClubOffersMessageComposer(windowId));
    }, [enabled, windowId]);

    return { data };
};
