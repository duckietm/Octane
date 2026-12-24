import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { IPurchasableOffer } from '../../../../../api';
import { CatalogOfferTileView } from './CatalogOfferTileView';

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@octane/renderer')>()),
    MouseEventType: { MOUSE_CLICK: 'click', MOUSE_DOWN: 'mousedown', MOUSE_UP: 'mouseup', ROLL_OUT: 'mouseout' }
}));

const offer = (getIconUrl?: () => string) =>
    ({
        offerId: 90,
        localizationName: 'Sedia classica',
        priceInCredits: 4,
        priceInActivityPoints: 0,
        clubLevel: 0,
        pricingModel: 'single',
        product: {
            productType: 's',
            productClassId: 12,
            productCount: 1,
            furnitureData: { className: '' },
            getIconUrl
        }
    }) as unknown as IPurchasableOffer;

describe('catalog offer tile', () => {
    it('is keyboard selectable and does not expose technical ids to shoppers', () => {
        const selectOffer = vi.fn();
        const item = offer(() => 'icon.png');

        render(<CatalogOfferTileView offer={item} selectOffer={selectOffer} />);

        const tile = screen.getByRole('option', { name: 'Sedia classica' });
        expect(tile).not.toHaveAttribute('title', expect.stringContaining('Offer'));

        fireEvent.keyDown(tile, { key: 'Enter' });
        expect(selectOffer).toHaveBeenCalledWith(item);
    });

    it('keeps rendering when an imported product has no getIconUrl method', () => {
        expect(() => render(<CatalogOfferTileView offer={offer()} selectOffer={() => undefined} />)).not.toThrow();
    });

    it('shows the compact club-level marker and both configured prices on restricted offers', () => {
        const clubOffer = {
            ...offer(),
            clubLevel: 1,
            priceInCredits: 5,
            priceInActivityPoints: 200,
            activityPointType: 5
        };

        const { container } = render(<CatalogOfferTileView offer={clubOffer} selectOffer={() => undefined} />);

        expect(screen.getByLabelText('Habbo Club')).toBeInTheDocument();
        expect(container.querySelector('.octane-catalog-grid-price')).toHaveClass('is-multi-price');
        expect(container.querySelectorAll('.octane-catalog-grid-price-entry')).toHaveLength(2);
        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('200')).toBeInTheDocument();
        expect(screen.getByText('+')).toBeInTheDocument();
    });

    it('keeps an empty price plate when the offer has no price but the page is a priced one', () => {
        const unpricedOffer = { ...offer(), priceInCredits: 0, priceInActivityPoints: 0 };

        const { container } = render(<CatalogOfferTileView offer={unpricedOffer} pageUsesBaseTemplate={false} selectOffer={() => undefined} />);

        expect(container.querySelector('.layout-grid-item')).not.toHaveClass('uses-base-grid-template');
        expect(container.querySelector('.octane-catalog-grid-price')).toHaveClass('is-empty-price');
        expect(container.querySelectorAll('.octane-catalog-grid-price-entry')).toHaveLength(0);
    });

    it('reads its own offer when no page verdict reaches it', () => {
        const unpricedOffer = { ...offer(), priceInCredits: 0, priceInActivityPoints: 0 };

        const { container } = render(<CatalogOfferTileView offer={unpricedOffer} selectOffer={() => undefined} />);

        expect(container.querySelector('.layout-grid-item')).toHaveClass('uses-base-grid-template');
        expect(container.querySelector('.octane-catalog-grid-price')).toBeNull();
    });

    it('is dragged out of the grid with the mouse held, whether or not the inventory is open', () => {
        const requestOfferToMover = vi.fn();
        const item = offer();

        render(<CatalogOfferTileView itemActive offer={item} requestOfferToMover={requestOfferToMover} selectOffer={() => undefined} />);

        const tile = screen.getAllByRole('option').at(-1).querySelector('.layout-grid-item');

        fireEvent.mouseOut(tile, { buttons: 1, relatedTarget: document.body });
        expect(requestOfferToMover).not.toHaveBeenCalled();

        fireEvent.mouseDown(tile, { buttons: 1 });
        fireEvent.mouseOut(tile, { buttons: 1, relatedTarget: document.body });
        expect(requestOfferToMover).toHaveBeenCalledWith(item);
    });
});
