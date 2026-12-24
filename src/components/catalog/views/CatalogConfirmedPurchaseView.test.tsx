/* @vitest-environment jsdom */
import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IPurchasableOffer } from '../../../api';
import type { CatalogPurchaseConfirmView } from './CatalogPurchaseConfirmView';

type ConfirmDialogProps = ComponentProps<typeof CatalogPurchaseConfirmView>;

const state = vi.hoisted(() => ({
    credits: 100,
    points: 100,
    messages: new Map<string, (event: unknown) => void>(),
    ui: new Map<string, (event: unknown) => void>(),
    simpleAlert: vi.fn(),
    showConfirm: vi.fn(),
    showSingleBubble: vi.fn(),
    dialog: null as ConfirmDialogProps | null
}));

vi.mock('@octane/renderer', () => ({
    LtdRaffleEnteredMessageEvent: class LtdRaffleEnteredMessageEvent {},
    LtdRaffleResultMessageEvent: class LtdRaffleResultMessageEvent {},
    NotEnoughBalanceMessageEvent: class NotEnoughBalanceMessageEvent {}
}));
vi.mock('../../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    LocalizeText: (key: string) => key,
    NotificationBubbleType: { LTD: 'ltd' },
    OpenUrl: vi.fn()
}));
vi.mock('../../../api/catalog/CatalogBundleDiscount', () => ({ getCatalogBundlePrice: (price: number) => ({ price }) }));
vi.mock('../../../api/utils/localizeWithFallback', () => ({ localizeWithFallback: (_key: string, fallback: string) => fallback }));
vi.mock('../../../events', () => ({
    CatalogPurchasedEvent: { PURCHASE_SUCCESS: 'success' },
    CatalogPurchaseFailureEvent: { PURCHASE_FAILED: 'failed' },
    CatalogPurchaseNotAllowedEvent: { NOT_ALLOWED: 'not-allowed' },
    CatalogPurchaseSoldOutEvent: { SOLD_OUT: 'sold-out' }
}));
vi.mock('../../../hooks', () => ({
    useCatalogBundleDiscountRuleset: () => ({ data: null }),
    useMessageEvent: (type: { name: string }, handler: (event: unknown) => void) => state.messages.set(type.name, handler),
    useNotificationActions: () => ({ showConfirm: state.showConfirm, showSingleBubble: state.showSingleBubble, simpleAlert: state.simpleAlert }),
    usePurse: () => ({ getCurrencyAmount: (type: number) => (type === -1 ? state.credits : state.points) }),
    useUiEvent: (type: string, handler: (event: unknown) => void) => state.ui.set(type, handler)
}));
vi.mock('./CatalogPurchaseConfirmView', () => ({
    CatalogPurchaseConfirmView: (props: ConfirmDialogProps) => {
        state.dialog = props;

        return null;
    }
}));

import { CatalogConfirmedPurchaseView } from './CatalogConfirmedPurchaseView';

const offer = { offerId: 4, priceInCredits: 5, priceInActivityPoints: 0, activityPointType: 0, bundlePurchaseAllowed: false } as unknown as IPurchasableOffer;

const start = (props: Record<string, unknown> = {}) => {
    const onSend = vi.fn();
    const onOutcome = vi.fn();

    render(<CatalogConfirmedPurchaseView offer={offer} onOutcome={onOutcome} onSend={onSend} {...props} />);

    return { onSend, onOutcome };
};

afterEach(cleanup);

beforeEach(() => {
    vi.clearAllMocks();
    state.messages.clear();
    state.ui.clear();
    state.credits = 100;
    state.points = 100;
    state.dialog = null;
});

describe('CatalogConfirmedPurchaseView', () => {
    it('asks, sends once and reports the bought item', () => {
        const { onSend, onOutcome } = start();

        expect(onSend).not.toHaveBeenCalled();

        act(() => state.dialog.onConfirm());
        act(() => state.dialog.onConfirm());
        expect(onSend).toHaveBeenCalledTimes(1);

        act(() => state.ui.get('success')?.({}));
        act(() => state.ui.get('failed')?.({ code: 1 }));
        expect(onOutcome.mock.calls).toEqual([['bought']]);
        expect(state.simpleAlert).not.toHaveBeenCalled();
    });

    it('sends at once when confirmations are off', () => {
        const { onSend } = start({ skipConfirmation: true });

        expect(onSend).toHaveBeenCalledTimes(1);
        expect(state.dialog).toBeNull();
    });

    it('says which balance is short instead of asking', () => {
        state.credits = 1;
        const { onSend, onOutcome } = start();

        expect(state.showConfirm.mock.calls[0][0]).toBe('catalog.alert.notenough.credits.description');
        expect(onOutcome).toHaveBeenCalledWith('refused');
        expect(onSend).not.toHaveBeenCalled();
    });

    it.each([
        ['failed', { code: 5 }, 'catalog.alert.purchaseerror.description.5'],
        ['failed', { code: 0 }, 'catalog.alert.purchaseerror.description'],
        ['not-allowed', { code: 1 }, 'catalog.alert.purchasenotallowed.hc.description'],
        ['not-allowed', { code: 0 }, 'catalog.alert.purchasenotallowed.unknown.description'],
        ['sold-out', {}, 'catalog.alert.limited_edition_sold_out.message']
    ])('says why the server refused it: %s %o', (type, event, text) => {
        const { onOutcome } = start();

        act(() => state.dialog.onConfirm());
        act(() => state.ui.get(type)?.(event));

        expect(state.simpleAlert.mock.calls.map((call) => call[0])).toEqual([text]);
        expect(onOutcome).toHaveBeenCalledWith('refused');
    });

    it('adds no second message to a refusal the server explained itself', () => {
        const { onOutcome } = start();

        act(() => state.dialog.onConfirm());
        act(() => state.ui.get('not-allowed')?.({ code: 2 }));

        expect(state.simpleAlert).not.toHaveBeenCalled();
        expect(onOutcome).toHaveBeenCalledWith('refused');
    });

    it('leaves the answers to purchases of other windows alone', () => {
        const { onOutcome } = start();

        act(() => state.ui.get('failed')?.({ code: 0 }));
        act(() => state.ui.get('success')?.({}));

        expect(onOutcome).not.toHaveBeenCalled();
        expect(state.simpleAlert).not.toHaveBeenCalled();
    });

    it('waits for the raffle of a limited item and ends with its result', () => {
        const { onOutcome } = start();

        act(() => state.dialog.onConfirm());
        act(() => state.messages.get('LtdRaffleEnteredMessageEvent')?.({}));
        expect(state.dialog.isRaffling).toBe(true);

        act(() => state.messages.get('LtdRaffleResultMessageEvent')?.({ getParser: () => ({ hasWon: false }) }));
        expect(onOutcome).toHaveBeenCalledWith('refused');
    });
});
