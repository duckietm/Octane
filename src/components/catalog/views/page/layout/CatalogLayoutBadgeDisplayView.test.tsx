import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ICatalogPage, IPurchasableOffer } from '../../../../../api';
import { useCatalogData } from '../../../../../hooks';
import { CatalogLayoutBadgeDisplayView } from './CatalogLayoutBadgeDisplayView';

type LayoutStubProps = { children?: ReactNode } & Record<string, unknown>;
type CatalogData = ReturnType<typeof useCatalogData>;

vi.mock('../../../../../api', () => ({
    LocalizeText: (key: string) => key,
    Offer: { PRICING_MODEL_BUNDLE: 'pricing_model_bundle' },
    ProductTypeEnum: { BADGE: 'b', FLOOR: 's' },
    SanitizeHtml: (value: string) => value,
    SanitizeHotelHtml: (value: string) => value
}));

vi.mock('../../../../../common', () => ({
    Column: ({ children, ...props }: LayoutStubProps) => <div {...props}>{children}</div>,
    Grid: ({ children, ...props }: LayoutStubProps) => <div {...props}>{children}</div>,
    Text: ({ children, dangerouslySetInnerHTML, ...props }: LayoutStubProps & { dangerouslySetInnerHTML?: { __html: string } }) =>
        dangerouslySetInnerHTML ? <span {...props} dangerouslySetInnerHTML={dangerouslySetInnerHTML} /> : <span {...props}>{children}</span>
}));

vi.mock('../../../../../hooks', () => ({
    getCatalogGridMetrics: () => ({ columnCount: 5, columnMinHeight: 74, columnMinWidth: 53 }),
    useCatalogData: vi.fn(),
    useCatalogDisplayPreferences: () => ({ density: 'standard', showTilePrices: true })
}));

vi.mock('../widgets/CatalogAddOnBadgeWidgetView', () => ({ CatalogAddOnBadgeWidgetView: () => <div data-testid="badge-image" /> }));
vi.mock('../widgets/CatalogBadgeSelectorWidgetView', () => ({
    CatalogBadgeSelectorWidgetView: () => <div data-testid="badge-selector" />
}));
vi.mock('../widgets/CatalogFirstProductSelectorWidgetView', () => ({ CatalogFirstProductSelectorWidgetView: () => null }));
vi.mock('../widgets/CatalogItemGridWidgetView', () => ({
    CatalogItemGridWidgetView: ({ className }: { className?: string }) => <div data-class={className} data-testid="offer-grid" />
}));
vi.mock('../widgets/CatalogLimitedItemWidgetView', () => ({ CatalogLimitedItemWidgetView: () => <div data-testid="limited-item" /> }));
vi.mock('../widgets/CatalogPreviewControls', () => ({ CatalogPreviewControls: () => <div data-testid="preview-controls" /> }));
vi.mock('../widgets/CatalogProductDetailsView', () => ({
    CatalogProductDetailsView: ({ offer }: { offer: IPurchasableOffer }) => (
        <div data-testid="product-details">
            {offer.localizationName} {offer.localizationDescription}
        </div>
    )
}));
vi.mock('../widgets/CatalogPurchaseWidgetView', () => ({ CatalogPurchaseWidgetView: () => <div data-testid="purchase" /> }));
vi.mock('../widgets/CatalogTotalPriceWidget', () => ({ CatalogTotalPriceWidget: () => <div data-testid="total-price" /> }));
vi.mock('../widgets/CatalogViewProductWidgetView', () => ({
    CatalogViewProductWidgetView: ({ height }: { height?: number }) => <div data-height={height} data-testid="product-preview" />
}));

const page = {
    localization: {
        getImage: () => 'intro.png',
        getText: () => 'Choose a badge display'
    }
} as unknown as ICatalogPage;

afterEach(cleanup);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useCatalogData).mockReturnValue({ currentOffer: null } as unknown as CatalogData);
});

describe('badge display catalog layout', () => {
    it('renders dedicated product, badge, preview and purchase regions', () => {
        render(<CatalogLayoutBadgeDisplayView page={page} hideNavigation={() => undefined} />);

        const layout = document.querySelector('.octane-catalog-badge-display-layout');

        expect(layout).toBeInTheDocument();
        expect(layout.querySelector('.octane-catalog-badge-product-picker')).toContainElement(screen.getByTestId('offer-grid'));
        expect(layout.querySelector('.octane-catalog-badge-picker')).toContainElement(screen.getByTestId('badge-selector'));
        expect(layout.querySelector('.octane-catalog-badge-preview')).toBeInTheDocument();
        expect(layout.querySelector('.octane-catalog-badge-purchase')).toBeInTheDocument();
        // The page's own grid is the one every page uses, in the standard density.
        expect(screen.getByTestId('offer-grid')).toHaveAttribute('data-class', expect.stringContaining('octane-catalog-grid-density-standard'));
        expect(layout.querySelector('.octane-catalog-badge-select-label')).toHaveTextContent('catalog_selectbadge');
    });

    it('shows the page introduction until a product is available', () => {
        render(<CatalogLayoutBadgeDisplayView page={page} hideNavigation={() => undefined} />);

        expect(screen.getByAltText('')).toHaveAttribute('src', 'intro.png');
        expect(screen.getByText('Choose a badge display')).toBeInTheDocument();
        expect(screen.queryByTestId('product-preview')).not.toBeInTheDocument();
    });

    it('shows the selected product preview, limited data, price and purchase controls', () => {
        vi.mocked(useCatalogData).mockReturnValue({
            currentOffer: {
                localizationDescription: 'Display your badge',
                localizationName: 'Badge Cabinet',
                product: { productType: 's' }
            },
            roomPreviewer: {}
        } as unknown as CatalogData);

        render(<CatalogLayoutBadgeDisplayView page={page} hideNavigation={() => undefined} />);

        expect(screen.getByTestId('product-preview')).toBeInTheDocument();
        expect(screen.getByTestId('preview-controls')).toBeInTheDocument();
        expect(screen.getByTestId('product-details')).toBeInTheDocument();
        expect(screen.getByTestId('limited-item')).toBeInTheDocument();
        expect(screen.getByText(/Badge Cabinet Display your badge/)).toBeInTheDocument();
        expect(screen.getByTestId('product-preview')).toHaveAttribute('data-height', '240');
        expect(screen.getByTestId('total-price')).toBeInTheDocument();
        expect(screen.getByTestId('total-price').closest('.octane-catalog-preview-price')).toBeInTheDocument();
        expect(screen.getByTestId('total-price').closest('.octane-catalog-price-frame')).toBeInTheDocument();
        expect(screen.getByTestId('purchase')).toBeInTheDocument();
    });
});

describe('CatalogLayoutBadgeDisplayView product view (AIR ProductViewCatalogWidget)', () => {
    const offerOf = (productType: string, pricingModel = 'pricing_model_single') =>
        ({ offerId: 1, pricingModel, localizationName: 'NL242', localizationDescription: '', product: { productType } }) as unknown as IPurchasableOffer;

    it('shows a badge offer on the light panel without a room preview or controls', () => {
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: offerOf('b'), roomPreviewer: null } as unknown as CatalogData);

        const { container } = render(<CatalogLayoutBadgeDisplayView page={page} hideNavigation={() => undefined} />);

        expect(screen.getByTestId('catalog-badge-offer-image')).toBeInTheDocument();
        expect(screen.queryByTestId('product-preview')).not.toBeInTheDocument();
        expect(screen.queryByTestId('preview-controls')).not.toBeInTheDocument();
        expect(container.querySelector('.octane-catalog-badge-preview')).toHaveClass('is-badge');
    });

    it('keeps the room preview and controls for a badge display furni', () => {
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: offerOf('s'), roomPreviewer: null } as unknown as CatalogData);

        render(<CatalogLayoutBadgeDisplayView page={page} hideNavigation={() => undefined} />);

        expect(screen.getByTestId('product-preview')).toBeInTheDocument();
        expect(screen.getByTestId('preview-controls')).toBeInTheDocument();
        expect(screen.queryByTestId('catalog-badge-offer-image')).not.toBeInTheDocument();
    });

    it('gives a deal no preview controls', () => {
        vi.mocked(useCatalogData).mockReturnValue({ currentOffer: offerOf('b', 'pricing_model_bundle'), roomPreviewer: null } as unknown as CatalogData);

        render(<CatalogLayoutBadgeDisplayView page={page} hideNavigation={() => undefined} />);

        expect(screen.getByTestId('product-preview')).toBeInTheDocument();
        expect(screen.queryByTestId('preview-controls')).not.toBeInTheDocument();
    });
});
