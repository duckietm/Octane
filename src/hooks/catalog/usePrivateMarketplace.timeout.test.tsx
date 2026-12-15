import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    sent: [] as unknown[],
    handlers: new Map<unknown, (event: unknown) => void>()
}));

vi.mock('../../api', () => ({
    GetConfigurationValue: (key: string, fallback: unknown) => (key === 'marketplace.private.enabled' ? true : fallback),
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: (composer: unknown) => h.sent.push(composer)
}));
vi.mock('@octane/renderer', () => {
    class Composer {
        public args: unknown[];

        public constructor(...args: unknown[]) {
            this.args = args;
        }
    }

    return {
        BuyMarketplaceOfferMessageComposer: class extends Composer {},
        GetPrivateMarketplaceOffersComposer: class extends Composer {},
        MakePrivateMarketplaceOfferComposer: class extends Composer {},
        MarketplaceBuyOfferResultEvent: class {},
        PrivateMarketplaceOfferResultEvent: class {},
        PrivateMarketplaceOffersEvent: class {}
    };
});
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => h.handlers.set(type, handler)
}));

import { MarketplaceBuyOfferResultEvent, PrivateMarketplaceOfferResultEvent } from '@octane/renderer';
import { PRIVATE_MARKETPLACE_TIMEOUT_MS, usePrivateMarketplace } from './usePrivateMarketplace';

const emit = (type: unknown, parser: object) => act(() => h.handlers.get(type)?.({ getParser: () => parser }));

beforeEach(() => {
    vi.useFakeTimers();
    h.sent.length = 0;
    h.handlers.clear();
});

afterEach(() => vi.useRealTimers());

describe('private marketplace waiting for the server', () => {
    it('unlocks buying again when no purchase result arrives', () => {
        const { result } = renderHook(() => usePrivateMarketplace(false, vi.fn(), vi.fn()));

        act(() => result.current.buy(5));
        act(() => result.current.buy(6));
        expect(h.sent).toHaveLength(1);
        expect(result.current.buyingOfferId).toBe(5);

        act(() => vi.advanceTimersByTime(PRIVATE_MARKETPLACE_TIMEOUT_MS));
        expect(result.current.buyingOfferId).toBe(-1);

        act(() => result.current.buy(6));
        expect(h.sent).toHaveLength(2);
    });

    it('unlocks the offer form again when no answer arrives, and still hears a later one only while posting', () => {
        const onFailed = vi.fn();
        const onPosted = vi.fn();
        const { result } = renderHook(() => usePrivateMarketplace(false, onFailed, onPosted));

        act(() => result.current.make(1, 10, ' Friend '));
        act(() => result.current.make(1, 10, 'Friend'));
        expect(h.sent).toHaveLength(1);
        expect(result.current.posting).toBe(true);

        act(() => vi.advanceTimersByTime(PRIVATE_MARKETPLACE_TIMEOUT_MS));
        expect(result.current.posting).toBe(false);

        emit(PrivateMarketplaceOfferResultEvent, { result: 0 });
        expect(onPosted).not.toHaveBeenCalled();

        act(() => result.current.make(1, 10, 'Friend'));
        emit(PrivateMarketplaceOfferResultEvent, { result: 0 });
        expect(onPosted).toHaveBeenCalledTimes(1);
        expect(result.current.posting).toBe(false);
    });

    it('a purchase result ends the wait and refreshes the offers', () => {
        const { result } = renderHook(() => usePrivateMarketplace(false, vi.fn(), vi.fn()));

        act(() => result.current.buy(5));
        emit(MarketplaceBuyOfferResultEvent, { result: 1 });

        expect(result.current.buyingOfferId).toBe(-1);
        expect(h.sent).toHaveLength(2);
    });
});
