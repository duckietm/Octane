import { AddLinkEventTracker } from '@octane/renderer';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInventoryTrade, useWiredTrading } from '../../hooks';
import { InventoryView } from './InventoryView';

vi.mock('../../hooks', () => ({
    useInventoryBadges: vi.fn(() => ({ badgeCodes: [] })),
    useInventoryFurni: vi.fn(() => ({ groupItems: [] })),
    useInventoryTrade: vi.fn(),
    useWiredTrading: vi.fn(),
    useInventoryUnseenTracker: vi.fn(() => ({ getCount: () => 0 })),
    useMessageEvent: vi.fn(),
    useOctaneEvent: vi.fn()
}));
vi.mock('./views/furniture/InventoryWiredTradeView', () => ({ InventoryWiredTradeView: () => <div className="wired-trade" /> }));
vi.mock('./views/furniture/InventoryTradeView', () => ({ InventoryTradeView: () => <div className="user-trade" /> }));
vi.mock('./views/furniture/InventoryFurnitureView', () => ({ InventoryFurnitureView: () => null }));
vi.mock('./views/furniture/InventoryFurnitureDeleteView', () => ({ InventoryFurnitureDeleteView: () => null }));
vi.mock('./views/badge/InventoryBadgeView', () => ({ InventoryBadgeView: () => null }));
vi.mock('./views/prefix/InventoryPrefixView', () => ({ InventoryPrefixView: () => null }));
vi.mock('./views/furniture/InventoryTradeNameScamWarningView', () => ({ InventoryTradeNameScamWarningView: () => null }));

afterEach(cleanup);

beforeEach(() => {
    vi.clearAllMocks();
});

describe('InventoryView', () => {
    it('closing the inventory during a wired trade cancels the trade, as AIR closingInventoryView does', () => {
        const cancel = vi.fn();
        const stopTrading = vi.fn();
        vi.mocked(useInventoryTrade).mockReturnValue({ isTrading: false, stopTrading } as unknown as ReturnType<typeof useInventoryTrade>);
        vi.mocked(useWiredTrading).mockReturnValue({ isOpen: true, cancel } as unknown as ReturnType<typeof useWiredTrading>);

        render(<InventoryView />);

        expect(document.querySelector('.wired-trade')).not.toBeNull();
        fireEvent.click(document.querySelector('.octane-card-close-button'));

        expect(cancel).toHaveBeenCalledTimes(1);
        expect(stopTrading).not.toHaveBeenCalled();
    });

    it('closing during a user trade stops that trade only', () => {
        const cancel = vi.fn();
        const stopTrading = vi.fn();
        vi.mocked(useInventoryTrade).mockReturnValue({ isTrading: true, stopTrading } as unknown as ReturnType<typeof useInventoryTrade>);
        vi.mocked(useWiredTrading).mockReturnValue({ isOpen: false, cancel } as unknown as ReturnType<typeof useWiredTrading>);

        render(<InventoryView />);
        fireEvent.click(document.querySelector('.octane-card-close-button'));

        expect(stopTrading).toHaveBeenCalledTimes(1);
        expect(cancel).not.toHaveBeenCalled();
    });

    it('minimises a user trade while another tab is open and brings it back on continue', () => {
        const stopTrading = vi.fn();
        vi.mocked(useInventoryTrade).mockReturnValue({ isTrading: true, stopTrading } as unknown as ReturnType<typeof useInventoryTrade>);
        vi.mocked(useWiredTrading).mockReturnValue({ isOpen: false, cancel: vi.fn() } as unknown as ReturnType<typeof useWiredTrading>);

        render(<InventoryView />);

        expect(document.querySelector('.user-trade')).not.toBeNull();
        expect(document.querySelector('.octane-trade-minimized')).toBeNull();

        const tabs = document.querySelectorAll('.octane-card-tab-item');

        // The last tab is never one a trade is made on.
        fireEvent.click(tabs[tabs.length - 1]);

        expect(document.querySelector('.user-trade')).toBeNull();
        expect(document.querySelector('.octane-trade-minimized')).not.toBeNull();
        expect(stopTrading).not.toHaveBeenCalled();

        fireEvent.click(document.querySelector('.octane-trade-minimized__button.is-continue'));

        expect(document.querySelector('.user-trade')).not.toBeNull();
        expect(document.querySelector('.octane-trade-minimized')).toBeNull();
    });

    it('cancelling from the minimised bar stops the trade', () => {
        const stopTrading = vi.fn();
        vi.mocked(useInventoryTrade).mockReturnValue({ isTrading: true, stopTrading } as unknown as ReturnType<typeof useInventoryTrade>);
        vi.mocked(useWiredTrading).mockReturnValue({ isOpen: false, cancel: vi.fn() } as unknown as ReturnType<typeof useWiredTrading>);

        render(<InventoryView />);

        const tabs = document.querySelectorAll('.octane-card-tab-item');

        fireEvent.click(tabs[tabs.length - 1]);
        fireEvent.click(document.querySelector('.octane-trade-minimized__button.is-cancel'));

        expect(stopTrading).toHaveBeenCalledTimes(1);
    });

    it('the toolbar button ends a trade and closes the inventory, also before the server answers', () => {
        const stopTrading = vi.fn();
        vi.mocked(useInventoryTrade).mockReturnValue({ isTrading: true, stopTrading } as unknown as ReturnType<typeof useInventoryTrade>);
        vi.mocked(useWiredTrading).mockReturnValue({ isOpen: false, cancel: vi.fn() } as unknown as ReturnType<typeof useWiredTrading>);

        render(<InventoryView />);

        const tracker = vi.mocked(AddLinkEventTracker).mock.calls[0][0];

        act(() => tracker.linkReceived('inventory/toggle'));

        expect(stopTrading).toHaveBeenCalledTimes(1);
        expect(document.querySelector('.user-trade')).toBeNull();
    });

    it('keeps the search of a tab while another tab is open', () => {
        vi.mocked(useInventoryTrade).mockReturnValue({ isTrading: false, stopTrading: vi.fn() } as unknown as ReturnType<typeof useInventoryTrade>);
        vi.mocked(useWiredTrading).mockReturnValue({ isOpen: false, cancel: vi.fn() } as unknown as ReturnType<typeof useWiredTrading>);

        render(<InventoryView />);

        const tracker = vi.mocked(AddLinkEventTracker).mock.calls[0][0];

        act(() => tracker.linkReceived('inventory/show/badges'));
        fireEvent.change(document.querySelector('.octane-inventory-filter-input'), { target: { value: 'gold' } });
        act(() => tracker.linkReceived('inventory/show/furni'));
        expect(document.querySelector<HTMLInputElement>('.octane-inventory-filter-input')?.value ?? '').toBe('');

        act(() => tracker.linkReceived('inventory/show/badges'));
        expect(document.querySelector<HTMLInputElement>('.octane-inventory-filter-input').value).toBe('gold');
    });
});
