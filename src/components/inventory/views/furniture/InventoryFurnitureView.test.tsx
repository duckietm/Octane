import { CreateLinkEvent, GetSessionDataManager, type IRoomSession, type MarketplaceConfigurationMessageParser } from '@octane/renderer';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GroupItem } from '../../../../api';

const setSelectedItem = vi.fn();
const h = vi.hoisted(() => ({
    selected: null as GroupItem | null,
    marketplace: null as Pick<MarketplaceConfigurationMessageParser, 'enabled'> | null,
    placed: vi.fn(),
    locked: false
}));

vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    attemptItemPlacement: h.placed,
    getGroupItemKey: () => 'key',
    LocalizeText: (key: string) => key
}));
vi.mock('../../../../api/user/accountSafetyLock', () => ({ isAccountSafetyLocked: () => h.locked }));
vi.mock('../../../../hooks', () => ({
    useInventoryFurni: () => ({
        groupItems: [h.selected],
        isLoaded: true,
        selectedItem: h.selected,
        setSelectedItem,
        activate: () => 1,
        deactivate: () => {}
    }),
    usePlayTestRestricted: () => false,
    useMarketplaceConfiguration: () => ({ data: h.marketplace })
}));
vi.mock('../../../../common', async (importOriginal) => ({ ...(await importOriginal<object>()), LayoutRoomPreviewerView: () => <div /> }));
vi.mock('@layout/InfiniteGrid', () => ({ InfiniteGrid: () => <div /> }));
vi.mock('../InventoryCategoryEmptyView', () => ({ InventoryCategoryEmptyView: () => <div className="empty-view" /> }));

import { InventoryFurnitureView } from './InventoryFurnitureView';

const item = (id: number, overrides: object = {}) => ({
    id,
    ref: id,
    type: 7,
    isWallItem: false,
    flatId: -1,
    locked: false,
    rentable: false,
    secondsToExpiration: -1,
    hasRentPeriodStarted: true,
    stuffData: { rarityLevel: -1, getLegacyString: () => '' },
    ...overrides
});

const group = (items: ReturnType<typeof item>[], overrides: object = {}) =>
    ({
        name: 'Bed',
        description: '',
        type: 7,
        category: 1,
        isWallItem: false,
        isSellable: true,
        items,
        stuffData: { rarityLevel: -1 },
        getLastItem: () => items[items.length - 1] ?? null,
        getUnlockedCount: () => items.length,
        ...overrides
    }) as unknown as GroupItem;

const show = (roomSession: IRoomSession | null = { isPrivateRoom: true } as unknown as IRoomSession) =>
    render(<InventoryFurnitureView filteredGroupItems={[h.selected]} roomPreviewer={null} roomSession={roomSession} sectionGroupItems={[h.selected]} />);

const button = (name: string) => screen.queryByRole('button', { name }) as HTMLButtonElement;

beforeEach(() => {
    vi.clearAllMocks();
    h.selected = group([item(1)]);
    h.marketplace = null;
    h.locked = false;
    vi.mocked(GetSessionDataManager).mockReturnValue({
        getWallItemData: () => ({ isExternalImage: true, className: 'external_image_wallitem_poster_small' }),
        getFloorItemData: () => ({ className: 'rent_sofa', rentCouldBeUsedForBuyout: true, purchaseCouldBeUsedForBuyout: true })
    } as unknown as ReturnType<typeof GetSessionDataManager>);
});
afterEach(cleanup);

describe('InventoryFurnitureView', () => {
    it('shows the empty view for a tab without items, even when other tabs hold furni', () => {
        const { container } = render(<InventoryFurnitureView filteredGroupItems={[]} roomPreviewer={null} roomSession={null} sectionGroupItems={[]} />);

        expect(container.querySelector('.empty-view')).not.toBeNull();
        expect(container.querySelector('.octane-inventory-furni')).toBeNull();
        // The bed of the furni tab does not stay selected in the empty rentables tab.
        expect(setSelectedItem).toHaveBeenCalledWith(null);
    });

    it('places only in a private room', () => {
        show(null);
        expect(button('inventory.furni.placetoroom').disabled).toBe(true);

        cleanup();
        show();
        expect(button('inventory.furni.placetoroom').disabled).toBe(false);
    });

    it('does not sell while the marketplace is off or the account is safety locked', () => {
        show();
        expect(button('inventory.marketplace.sell')).not.toBeNull();

        cleanup();
        h.marketplace = { enabled: false };
        show();
        expect(button('inventory.marketplace.sell')).toBeNull();

        cleanup();
        h.marketplace = null;
        h.locked = true;
        show();
        expect(button('inventory.marketplace.sell')).toBeNull();
    });

    it('walks through the photos of a stack and places the one shown', () => {
        const photo = (id: number, message: string) =>
            item(id, { isWallItem: true, stuffData: { rarityLevel: -1, getLegacyString: () => JSON.stringify({ m: message }) } });

        h.selected = group([photo(1, 'first'), photo(2, 'second')], { isWallItem: true });
        const { container } = show();
        const description = () => container.querySelector('.octane-inventory-furni-desc').textContent;

        expect(button('inventory.marketplace.sell')).toBeNull();
        expect(description()).toBe('second');

        fireEvent.click(button('Next'));
        expect(description()).toBe('first');

        fireEvent.click(button('inventory.furni.placetoroom'));
        expect(h.placed).toHaveBeenCalledWith(h.selected, false, h.selected.items[0]);

        fireEvent.click(button('Next'));
        expect(description()).toBe('second');

        fireEvent.click(button('View'));
        expect(document.querySelector('[data-testid="inventory-photo"]').textContent).toContain('second');
    });

    it('shows how long a rented furni stays, with extend and buy', () => {
        h.selected = group([item(5, { rentable: true, secondsToExpiration: 60 })]);
        const { container } = show();

        expect(container.querySelector('.octane-inventory-furni-extra').textContent).toContain('Rental time left');

        fireEvent.click(button('Extend'));
        expect(CreateLinkEvent).toHaveBeenLastCalledWith('rent-furni/extend/5/S/7');

        fireEvent.click(button('Buy for good'));
        expect(CreateLinkEvent).toHaveBeenLastCalledWith('rent-furni/buyout/5/S/7');
    });
});
