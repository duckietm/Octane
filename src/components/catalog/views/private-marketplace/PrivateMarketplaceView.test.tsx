import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ButtonHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrivateMarketplaceView } from './PrivateMarketplaceView';

const mocks = vi.hoisted(() => ({
    trackers: [] as { eventUrlPrefix: string; linkReceived: (url: string) => void }[],
    buy: vi.fn(),
    make: vi.fn(),
    showConfirm: vi.fn(),
    simpleAlert: vi.fn(),
    activate: vi.fn(() => 3),
    deactivate: vi.fn(),
    credits: 100
}));

vi.mock('@octane/renderer', () => ({
    AddLinkEventTracker: (tracker: { eventUrlPrefix: string; linkReceived: (url: string) => void }) => mocks.trackers.push(tracker),
    RemoveLinkEventTracker: vi.fn(),
    GetSessionDataManager: () => ({
        getFloorItemData: (id: number) => (id === 40 ? { name: 'Golden Throne' } : null),
        getWallItemData: () => null
    })
}));

vi.mock('../../../../common/SuggestInput', () => ({
    SuggestInput: ({ value, onChange, options, ...rest }: { value: string; onChange: (value: string) => void; options: string[]; 'aria-label'?: string }) => (
        <input aria-label={rest['aria-label']} data-options={options.join(',')} value={value} onChange={(event) => onChange(event.target.value)} />
    )
}));

vi.mock('../../../../api', () => ({
    GetImageIconUrlForProduct: (type: string, id: number) => `icon://${type}${id}`,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    NotificationAlertType: { DEFAULT: 'default' }
}));

vi.mock('../../../../common', () => ({
    BaseButton: ({ children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) => (
        <button type="button" {...rest}>
            {children}
        </button>
    ),
    LayoutImage: () => null,
    Select: ({
        children,
        value,
        onChange,
        ...rest
    }: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & { onChange: (event: { target: { value: string } }) => void }) => (
        <select value={value} onChange={(event) => onChange({ target: { value: event.target.value } })} {...rest}>
            {children}
        </select>
    ),
    ToggleButton: ({ children, pressed, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { pressed?: boolean }) => (
        <button type="button" aria-pressed={pressed} {...rest}>
            {children}
        </button>
    )
}));

vi.mock('../../../../common/native-text/NativeTextTree', () => ({ NativeTextTree: ({ children }: { children?: ReactNode }) => children }));

vi.mock('../../../../layout', () => {
    const Card = ({ children }: { children?: ReactNode }) => <div>{children}</div>;

    return {
        OctaneCard: Object.assign(Card, {
            Header: ({ headerText }: { headerText: string }) => <h1>{headerText}</h1>,
            Content: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
            Tabs: ({ children }: { children?: ReactNode }) => <div>{children}</div>
        })
    };
});

const group = (id: number, name: string, count = 1) => ({ name, isSellable: true, getLastItem: () => ({ id }), getTotalCount: () => count });

vi.mock('../../../../hooks', () => ({
    PRIVATE_OFFER_FRIEND_SUGGESTIONS: 6,
    privateOfferFriendNames: (names: string[]) => names,
    visiblePrivateOffers: (offers: { sellerName: string }[], search: string) => offers.filter((offer) => !search || offer.sellerName.includes(search)),
    useFriends: () => ({ friends: [{ name: 'Friend' }, { name: 'Buddy' }] }),
    privateOfferItems: (groups: unknown[]) => groups,
    privateOfferTimeText: (minutes: number) => `${minutes} min left`,
    useInventoryFurni: () => ({ groupItems: [group(31, 'Throne', 2)], activate: mocks.activate, deactivate: mocks.deactivate }),
    useNotificationActions: () => ({ showConfirm: mocks.showConfirm, simpleAlert: mocks.simpleAlert }),
    usePrivateMarketplace: () => ({
        enabled: true,
        offers: [{ offerId: 11, price: 101, furniType: 1, spriteId: 40, sellerName: 'Seller', minutesLeft: 90 }],
        buy: mocks.buy,
        buyingOfferId: -1,
        make: mocks.make,
        posting: false
    }),
    usePurse: () => ({ getCurrencyAmount: () => mocks.credits })
}));

const open = () => {
    render(<PrivateMarketplaceView />);
    act(() => mocks.trackers.find((tracker) => tracker.eventUrlPrefix === 'marketplace-private/')?.linkReceived('marketplace-private/show'));
};

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.trackers.length = 0;
    mocks.credits = 100;
});

describe('PrivateMarketplaceView', () => {
    it('stays closed until its link opens it', () => {
        render(<PrivateMarketplaceView />);

        expect(screen.queryByText('Private offers')).toBeNull();
    });

    it('lists the offers made to the player and buys one after asking', () => {
        mocks.credits = 500;
        open();

        expect(screen.getByText('Golden Throne')).toBeTruthy();
        expect(screen.getByText('From Seller')).toBeTruthy();
        expect(screen.getByText('101 credits')).toBeTruthy();
        expect(screen.getByText('90 min left')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Buy' }));
        expect(mocks.showConfirm.mock.calls[0][0]).toBe('Buy this item from Seller for 101 credits?');

        mocks.showConfirm.mock.calls[0][1]();
        expect(mocks.buy).toHaveBeenCalledWith(11);
    });

    it('searches and sorts the offers', () => {
        open();

        expect(screen.getByRole('combobox', { name: 'Sort' })).toBeTruthy();

        fireEvent.change(screen.getByRole('textbox', { name: 'Search' }), { target: { value: 'nobody' } });

        expect(screen.queryByText('Golden Throne')).toBeNull();
        expect(screen.getByText('No offer matches your search.')).toBeTruthy();
    });

    it('says so when the player cannot pay', () => {
        mocks.credits = 50;
        open();

        fireEvent.click(screen.getByRole('button', { name: 'Buy' }));

        expect(mocks.showConfirm).not.toHaveBeenCalled();
        expect(mocks.simpleAlert.mock.calls[0][0]).toBe('You do not have enough credits to buy this.');
    });

    it('offers an item to one player', () => {
        open();
        fireEvent.click(screen.getByRole('button', { name: 'Offer an item' }));

        expect(mocks.activate).toHaveBeenCalled();

        const send = screen.getByRole('button', { name: 'Send offer' }) as HTMLButtonElement;

        expect(send.disabled).toBe(true);

        fireEvent.change(screen.getByRole('combobox', { name: 'Item' }), { target: { value: '31' } });
        fireEvent.change(screen.getByLabelText('Price (credits)'), { target: { value: '4a5' } });
        fireEvent.change(screen.getByRole('textbox', { name: 'Player name' }), { target: { value: ' Friend ' } });
        expect(screen.getByText('Throne (2)')).toBeTruthy();
        expect(screen.getByLabelText('Player name').getAttribute('data-options')).toBe('Friend,Buddy');

        fireEvent.click(send);
        expect(mocks.make).toHaveBeenCalledWith(31, 45, ' Friend ');
    });
});
