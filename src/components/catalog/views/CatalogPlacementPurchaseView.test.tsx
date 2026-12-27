/* @vitest-environment jsdom */
import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CatalogConfirmedPurchaseView, CatalogPurchaseOutcome } from './CatalogConfirmedPurchaseView';

type ConfirmedPurchaseProps = ComponentProps<typeof CatalogConfirmedPurchaseView>;

const state = vi.hoisted(() => ({ props: null as ConfirmedPurchaseProps | null, skip: false, sent: [] as unknown[] }));

vi.mock('../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../api')>()),
    SendMessageComposer: (composer: unknown) => state.sent.push(composer)
}));
vi.mock('../../../hooks', () => ({ useCatalogSkipPurchaseConfirmation: () => [state.skip, vi.fn()] }));
vi.mock('./CatalogConfirmedPurchaseView', () => ({
    CatalogConfirmedPurchaseView: (props: ConfirmedPurchaseProps) => {
        state.props = props;

        return <div data-testid="ask" />;
    }
}));

import { type IPurchasableOffer, PlacedObjectPurchaseData } from '../../../api';
import { INITIAL_CATALOG_UI_STATE, useCatalogStore } from '../../../hooks/catalog/catalogStore';
import { CatalogPlacementPurchaseView } from './CatalogPlacementPurchaseView';

const offer = (limited = false) =>
    ({ offerId: 40, page: { pageId: 12 }, product: { extraParam: 'x', isUniqueLimitedItem: limited } }) as unknown as IPurchasableOffer;
const drop = (limited = false) => new PlacedObjectPurchaseData(5, -40, 10, '', 2, 3, 0, offer(limited));

const resetPlacedOfferData = vi.fn();
const requestOfferToMover = vi.fn();

afterEach(cleanup);

beforeEach(() => {
    vi.clearAllMocks();
    state.props = null;
    state.skip = false;
    state.sent.length = 0;
    useCatalogStore.setState({ ...INITIAL_CATALOG_UI_STATE, resetPlacedOfferData, requestOfferToMover });
});

describe('CatalogPlacementPurchaseView', () => {
    it('asks about a dropped shop furni while the catalogue itself is closed, and buys it', () => {
        const { queryByTestId } = render(<CatalogPlacementPurchaseView />);

        expect(queryByTestId('ask')).toBeNull();

        act(() => useCatalogStore.setState({ placementToBuy: drop() }));
        expect(queryByTestId('ask')).not.toBeNull();
        expect(state.props.skipConfirmation).toBe(false);

        act(() => state.props.onSend());
        expect(state.sent).toHaveLength(1);

        act(() => state.props.onOutcome('bought'));
        expect(queryByTestId('ask')).toBeNull();
        expect(resetPlacedOfferData).not.toHaveBeenCalled();
        expect(requestOfferToMover).not.toHaveBeenCalled();
    });

    it.each<CatalogPurchaseOutcome>(['cancelled', 'refused'])('takes the furni back when the purchase is %s', (outcome) => {
        render(<CatalogPlacementPurchaseView />);
        act(() => useCatalogStore.setState({ placementToBuy: drop(), catalogPlaceMultipleObjects: true }));
        act(() => state.props.onOutcome(outcome));

        expect(resetPlacedOfferData).toHaveBeenCalledWith();
        expect(requestOfferToMover).not.toHaveBeenCalled();
    });

    it('puts the next copy on the cursor when several are placed', () => {
        render(<CatalogPlacementPurchaseView />);
        act(() => useCatalogStore.setState({ placementToBuy: drop(), catalogPlaceMultipleObjects: true }));
        act(() => state.props.onOutcome('bought'));

        expect(requestOfferToMover).toHaveBeenCalledTimes(1);
    });

    it('still asks for a limited item when confirmations are off', () => {
        state.skip = true;
        render(<CatalogPlacementPurchaseView />);

        act(() => useCatalogStore.setState({ placementToBuy: drop() }));
        expect(state.props.skipConfirmation).toBe(true);

        act(() => useCatalogStore.setState({ placementToBuy: drop(true) }));
        expect(state.props.skipConfirmation).toBe(false);
    });
});
