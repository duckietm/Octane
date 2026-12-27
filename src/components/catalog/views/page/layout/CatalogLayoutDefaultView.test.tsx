import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ICatalogPage } from '../../../../../api';
import { DESKTOP_LAYOUT } from '../../../../../api/handheld/handheldLayout';
import { useCatalogData, useCatalogDisplayPreferences, useCatalogUiState } from '../../../../../hooks';
import { useHandheldStore } from '../../../../../state/handheldStore';
import { CatalogLayoutDefaultView } from './CatalogLayoutDefaultView';

type DisplayPreferences = ReturnType<typeof useCatalogDisplayPreferences>;

vi.mock('../../../../../api', () => ({
    CatalogType: { NORMAL: 'NORMAL', BUILDER: 'BUILDERS_CLUB' },
    GetConfigurationValue: vi.fn((key: string) => key === 'catalog.multiple.purchase.enabled'),
    LocalizeText: (key: string) => key,
    ProductTypeEnum: { BADGE: 'b', FLOOR: 's' },
    SanitizeHtml: (value: string) => value,
    SanitizeHotelHtml: (value: string) => value
}));

vi.mock('../../../../../common', () => ({ Text: () => null }));

const activateNode = vi.hoisted(() => vi.fn());
const admin = vi.hoisted(() => ({ mode: false }));

vi.mock('../../../../../hooks', () => ({
    getCatalogGridMetrics: () => ({}),
    useCatalogData: vi.fn(),
    useCatalogDisplayPreferences: vi.fn(),
    useCatalogActions: vi.fn(() => ({ activateNode })),
    useCatalogUiState: vi.fn(() => ({ currentType: 'NORMAL' }))
}));

vi.mock('../../../CatalogAdminContext', () => ({ useCatalogAdmin: () => ({ adminMode: admin.mode }) }));
vi.mock('../../catalog-icon/CatalogIconView', () => ({ CatalogIconView: () => null }));

vi.mock('./HandheldCatalogLayoutDefaultView', () => ({ HandheldCatalogLayoutDefaultView: () => <div data-testid="handheld-layout" /> }));
vi.mock('../../catalog-header/CatalogHeaderView', () => ({ CatalogHeaderView: () => null }));
vi.mock('../widgets/CatalogAddOnBadgeWidgetView', () => ({ CatalogAddOnBadgeWidgetView: () => null }));
vi.mock('../widgets/CatalogItemGridWidgetView', () => ({ CatalogItemGridWidgetView: () => null }));
vi.mock('../widgets/CatalogLimitedItemWidgetView', () => ({ CatalogLimitedItemWidgetView: () => null }));
vi.mock('../widgets/CatalogPreviewControls', () => ({ CatalogPreviewControls: () => null }));
vi.mock('../widgets/CatalogProductDetailsView', () => ({ CatalogProductDetailsView: () => null }));
vi.mock('../widgets/CatalogPurchaseSelectionPrompt', () => ({ CatalogPurchaseSelectionPrompt: () => null }));
vi.mock('../widgets/CatalogPurchaseWidgetView', () => ({ CatalogPurchaseWidgetView: () => null }));
vi.mock('../widgets/CatalogSpinnerWidgetView', () => ({ CatalogSpinnerWidgetView: () => null }));
vi.mock('../widgets/CatalogTotalPriceWidget', () => ({ CatalogTotalPriceWidget: () => null }));
vi.mock('../widgets/CatalogViewProductWidgetView', () => ({ CatalogViewProductWidgetView: () => null }));

const page = {
    localization: {
        getImage: () => '',
        getText: () => ''
    }
} as unknown as ICatalogPage;

afterEach(cleanup);

beforeEach(() => {
    vi.mocked(useCatalogDisplayPreferences).mockReturnValue({ density: 'standard', showTilePrices: true } as unknown as DisplayPreferences);
    vi.mocked(useCatalogData).mockReturnValue({
        currentOffer: { product: { productType: 's' } },
        currentPage: page,
        roomPreviewer: null
    } as unknown as ReturnType<typeof useCatalogData>);
});

describe('default catalog layout', () => {
    it('lets the product preview fill the exact 360px AIR region', () => {
        const view = render(<CatalogLayoutDefaultView hideNavigation={() => undefined} page={page} />);
        const preview = view.container.querySelector<HTMLElement>('.octane-catalog-offer-preview');

        expect(preview).not.toBeNull();
        expect(preview.style.width).toBe('100%');
        expect(preview.style.minWidth).toBe('0px');
        expect(preview.style.flexGrow).toBe('1');
    });

    it('keeps the AIR layout on the desktop and hands a phone its own grid and product panel', () => {
        const desktop = render(<CatalogLayoutDefaultView hideNavigation={() => undefined} page={page} />);

        expect(desktop.container.querySelector('.octane-catalog-default-layout')).not.toBeNull();
        expect(desktop.queryByTestId('handheld-layout')).toBeNull();
        cleanup();

        useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } });

        try {
            const phone = render(<CatalogLayoutDefaultView hideNavigation={() => undefined} page={page} />);

            expect(phone.getByTestId('handheld-layout')).toBeInTheDocument();
            expect(phone.container.querySelector('.octane-catalog-default-layout')).toBeNull();
        } finally {
            useHandheldStore.setState({ layout: DESKTOP_LAYOUT });
        }
    });

    describe('a heading page', () => {
        const children = [
            { pageId: 26, pageName: 'chests', localization: 'Chests', iconId: 1, isVisible: true, children: [] },
            { pageId: 27, pageName: 'bots', localization: 'Bots', iconId: 2, isVisible: true, children: [] }
        ];
        const headingPage: ICatalogPage = { ...page, pageId: 25, offers: [] };

        beforeEach(() => {
            admin.mode = false;
            activateNode.mockClear();
            vi.mocked(useCatalogUiState).mockReturnValue({
                currentType: 'NORMAL',
                activeNodes: [{ pageId: 25, isVisible: true, children }]
            } as unknown as ReturnType<typeof useCatalogUiState>);
        });

        it('lists its sub-pages instead of an empty grid and opens the one clicked', () => {
            const view = render(<CatalogLayoutDefaultView hideNavigation={() => undefined} page={headingPage} />);

            expect(view.container.querySelector('.octane-catalog-default-layout')).toBeNull();
            expect(view.getAllByRole('listitem')).toHaveLength(2);

            fireEvent.click(view.getByText('Bots'));

            expect(activateNode).toHaveBeenCalledWith(children[1]);
        });

        it('keeps the grid for staff editing the catalogue', () => {
            admin.mode = true;

            const view = render(<CatalogLayoutDefaultView hideNavigation={() => undefined} page={headingPage} />);

            expect(view.container.querySelector('.octane-catalog-category-index')).toBeNull();
            expect(view.container.querySelector('.octane-catalog-default-layout')).not.toBeNull();
        });
    });
});
