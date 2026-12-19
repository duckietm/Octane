import type { PrivateMarketplaceOfferData } from '@octane/renderer';
import {
    BuyMarketplaceOfferMessageComposer,
    GetPrivateMarketplaceOffersComposer,
    MakePrivateMarketplaceOfferComposer,
    MarketplaceBuyOfferResultEvent,
    PrivateMarketplaceOfferResultEvent,
    PrivateMarketplaceOffersEvent
} from '@octane/renderer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GetConfigurationValue, type GroupItem, localizeWithFallback, SendMessageComposer } from '../../api';
import { useMessageEvent } from '../events';

/** Result codes of a private offer (PrivateMarketplaceOfferResultParser). */
export const PRIVATE_OFFER_OK = 0;

/** Result codes of a marketplace purchase (MarketplaceBuyOfferResultParser). */
const BUY_OK = 1;
const BUY_NOT_ENOUGH_CREDITS = 4;

/** How long a purchase or a new offer waits for the server's answer before the buttons unlock again. */
export const PRIVATE_MARKETPLACE_TIMEOUT_MS = 15_000;

export const isPrivateMarketplaceEnabled = (): boolean => GetConfigurationValue<boolean>('marketplace.private.enabled', false);

/** The text for a refused private offer; empty for one that was posted. */
export const privateOfferErrorText = (result: number): string => {
    switch (result) {
        case PRIVATE_OFFER_OK:
            return '';
        case 1:
            return localizeWithFallback('marketplace.private.error.disabled', 'Private offers are not possible right now.');
        case 2:
            return localizeWithFallback('marketplace.private.error.no_user', 'There is no player with that name.');
        case 3:
            return localizeWithFallback('marketplace.private.error.not_allowed', 'You can only make a private offer to one of your friends.');
        case 4:
            return localizeWithFallback('marketplace.private.error.not_sellable', 'This item cannot be sold on the marketplace.');
        case 5:
            return localizeWithFallback('marketplace.private.error.price', 'That price is not allowed.');
        default:
            return localizeWithFallback('marketplace.private.error.failed', 'The offer could not be made. Please try again.');
    }
};

/** The text for a refused purchase of a private offer; empty for one that went through. */
export const privateBuyErrorText = (result: number): string => {
    if (result === BUY_OK) return '';
    if (result === BUY_NOT_ENOUGH_CREDITS) return localizeWithFallback('marketplace.private.buy.error.credits', 'You do not have enough credits to buy this.');

    return localizeWithFallback('marketplace.private.buy.error.gone', 'This offer is no longer available.');
};

/** How long an offer still stands, in hours (rounded up) or minutes. */
export const privateOfferTimeText = (minutes: number): string => {
    if (minutes >= 60) return localizeWithFallback('marketplace.private.time.hours', '%hours% h left').replace('%hours%', String(Math.ceil(minutes / 60)));

    return localizeWithFallback('marketplace.private.time.minutes', '%minutes% min left').replace('%minutes%', String(Math.max(0, minutes)));
};

export type PrivateOfferSort = 'newest' | 'price_low' | 'price_high' | 'ending';

/**
 * The offers shown for a search and a sort (client build 128's private marketplace): a search matches the furni's
 * name or the seller's; the server's order (newest first) is kept for 'newest', ties keep it too.
 */
export const visiblePrivateOffers = (
    offers: readonly PrivateMarketplaceOfferData[],
    search: string,
    sort: PrivateOfferSort,
    furniName: (offer: PrivateMarketplaceOfferData) => string
): PrivateMarketplaceOfferData[] => {
    const needle = (search ?? '').trim().toLowerCase();
    const shown = (offers ?? []).filter(
        (offer) => !needle || (offer.sellerName ?? '').toLowerCase().includes(needle) || (furniName(offer) ?? '').toLowerCase().includes(needle)
    );
    const order = new Map(shown.map((offer, index) => [offer, index]));
    const byServer = (a: PrivateMarketplaceOfferData, b: PrivateMarketplaceOfferData) => order.get(a) - order.get(b);

    switch (sort) {
        case 'price_low':
            return shown.sort((a, b) => a.price - b.price || byServer(a, b));
        case 'price_high':
            return shown.sort((a, b) => b.price - a.price || byServer(a, b));
        case 'ending':
            return shown.sort((a, b) => a.minutesLeft - b.minutesLeft || byServer(a, b));
        default:
            return shown;
    }
};

/** At most six friends for the recipient field: an exact match first, then names starting with the text, then the rest. */
export const PRIVATE_OFFER_FRIEND_SUGGESTIONS = 6;

export const privateOfferFriendNames = (friendNames: readonly string[], typed: string): string[] => {
    const needle = (typed ?? '').trim().toLowerCase();
    const rank = (name: string) => {
        const lower = name.toLowerCase();

        if (!needle) return 2;
        if (lower === needle) return 0;
        if (lower.startsWith(needle)) return 1;

        return lower.includes(needle) ? 2 : 3;
    };

    return [...new Set((friendNames ?? []).filter(Boolean))]
        .filter((name) => rank(name) < 3)
        .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
        .slice(0, PRIVATE_OFFER_FRIEND_SUGGESTIONS);
};

/** The inventory groups that may be offered: sellable furni, by name. */
export const privateOfferItems = (groupItems: GroupItem[]): GroupItem[] =>
    (groupItems ?? []).filter((group) => group.isSellable && group.getLastItem()).sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''));

/**
 * Private marketplace offers, behind `marketplace.private.enabled`: the offers made to the player (asked for while
 * the window is open), buying one through the ordinary marketplace purchase, and offering an inventory item to one
 * player. Refusals are handed to `onFailed`; `onPosted` hears a posted offer.
 */
export const usePrivateMarketplace = (active: boolean, onFailed: (text: string) => void, onPosted: () => void) => {
    const enabled = isPrivateMarketplaceEnabled();
    const [offers, setOffers] = useState<PrivateMarketplaceOfferData[]>([]);
    const [posting, setPosting] = useState(false);
    const [buyingOfferId, setBuyingOfferId] = useState(-1);
    const buyingRef = useRef(-1);
    const postingRef = useRef(false);
    const buyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const postTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // A lost answer used to keep the buy buttons or the offer form locked until the window was opened again.
    const releaseBuy = useCallback(() => {
        if (buyTimeoutRef.current) clearTimeout(buyTimeoutRef.current);

        buyTimeoutRef.current = null;
        buyingRef.current = -1;
        setBuyingOfferId(-1);
    }, []);

    const releasePost = useCallback(() => {
        if (postTimeoutRef.current) clearTimeout(postTimeoutRef.current);

        postTimeoutRef.current = null;
        postingRef.current = false;
        setPosting(false);
    }, []);

    useEffect(
        () => () => {
            if (buyTimeoutRef.current) clearTimeout(buyTimeoutRef.current);
            if (postTimeoutRef.current) clearTimeout(postTimeoutRef.current);
        },
        []
    );

    const refresh = useCallback(() => {
        if (enabled) SendMessageComposer(new GetPrivateMarketplaceOffersComposer());
    }, [enabled]);

    useEffect(() => {
        if (active) refresh();
    }, [active, refresh]);

    useMessageEvent<PrivateMarketplaceOffersEvent>(PrivateMarketplaceOffersEvent, (event) => {
        if (!enabled) return;

        setOffers([...(event.getParser()?.offers ?? [])]);
    });

    useMessageEvent<PrivateMarketplaceOfferResultEvent>(PrivateMarketplaceOfferResultEvent, (event) => {
        const parser = event.getParser();

        if (!parser || !postingRef.current) return;

        releasePost();

        const text = privateOfferErrorText(parser.result);

        if (text) onFailed(text);
        else onPosted();
    });

    useMessageEvent<MarketplaceBuyOfferResultEvent>(MarketplaceBuyOfferResultEvent, (event) => {
        const parser = event.getParser();

        if (!parser || buyingRef.current < 0) return;

        releaseBuy();
        refresh();

        const text = privateBuyErrorText(parser.result);

        if (text) onFailed(text);
    });

    const buy = useCallback(
        (offerId: number) => {
            if (buyingRef.current >= 0) return;

            buyingRef.current = offerId;
            setBuyingOfferId(offerId);
            buyTimeoutRef.current = setTimeout(releaseBuy, PRIVATE_MARKETPLACE_TIMEOUT_MS);
            SendMessageComposer(new BuyMarketplaceOfferMessageComposer(offerId));
        },
        [releaseBuy]
    );

    const make = useCallback(
        (itemId: number, price: number, recipientName: string) => {
            if (postingRef.current) return;

            postingRef.current = true;
            setPosting(true);
            postTimeoutRef.current = setTimeout(releasePost, PRIVATE_MARKETPLACE_TIMEOUT_MS);
            SendMessageComposer(new MakePrivateMarketplaceOfferComposer(itemId, price, recipientName.trim()));
        },
        [releasePost]
    );

    return { enabled, offers: enabled ? offers : [], refresh, buy, buyingOfferId, make, posting };
};
