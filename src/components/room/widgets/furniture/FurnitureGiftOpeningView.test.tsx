/* @vitest-environment jsdom */

import { GetRoomEngine, RoomObjectCategory, RoomObjectOperationType } from '@octane/renderer';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FurnitureGiftOpeningView } from './FurnitureGiftOpeningView';

const present = vi.hoisted(() => ({
    objectId: 5,
    classId: -1,
    itemType: null as string | null,
    text: 'hi',
    isOwnerOfFurniture: true,
    senderName: 'Henk',
    senderFigure: '',
    trustedSender: false,
    placedItemId: -1,
    placedItemType: null as string | null,
    placedInRoom: false,
    isSpaces: false,
    openPresent: vi.fn(),
    onClose: vi.fn()
}));

const inventory = vi.hoisted(() => ({ groupItems: [] as unknown[], attemptItemPlacement: vi.fn() }));

vi.mock('../../../../hooks', () => ({
    useFurniturePresentWidget: () => present,
    useInventoryFurni: () => ({ groupItems: inventory.groupItems }),
    useCatalogUiState: () => ({ setGiftReceiver: vi.fn() })
}));
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    attemptItemPlacement: inventory.attemptItemPlacement
}));
vi.mock('../../../../common', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    LayoutGiftTagView: () => <i data-testid="gift-card" />,
    LayoutCurrencyIcon: ({ className, type }: { className?: string; type: number }) => <i className={className} data-type={type} />
}));

describe('gift card banner (AIR packagecard_new warning)', () => {
    afterEach(cleanup);

    it('warns about links in the message for a gift from a player', () => {
        present.trustedSender = false;

        render(<FurnitureGiftOpeningView />);

        expect(document.querySelector('.octane-gift-banner.is-untrusted')).not.toBeNull();
        expect(document.querySelector('.octane-gift-banner__icon')).not.toBeNull();
        expect(screen.getByText(/NEVER visit websites/)).toBeInTheDocument();
    });

    it('says a staff gift is from staff, without the warning', () => {
        present.trustedSender = true;

        render(<FurnitureGiftOpeningView />);

        expect(document.querySelector('.octane-gift-banner.is-trusted')).not.toBeNull();
        expect(document.querySelector('.octane-gift-banner__icon')).toBeNull();
        expect(screen.getByText(/sent to you by a staff member/)).toBeInTheDocument();
        expect(screen.queryByText(/NEVER visit websites/)).toBeNull();
    });

    it('shows no banner once the gift is opened', () => {
        present.placedItemId = 9;

        render(<FurnitureGiftOpeningView />);

        expect(document.querySelector('.octane-gift-banner')).toBeNull();
        present.placedItemId = -1;
    });

    it('offers nothing to place for a present that held currency, and draws the currency icon', () => {
        present.placedItemId = 0;
        present.itemType = 'c';
        present.classId = -1;
        present.text = '500 Credits';

        render(<FurnitureGiftOpeningView />);

        expect(screen.getByText('500 Credits')).toBeInTheDocument();
        expect(document.querySelector('.octane-gift-currency-icon')).not.toBeNull();
        // Only "give a gift back" is left: no place-in-room button.
        expect(screen.getAllByRole('button')).toHaveLength(1);

        cleanup();
        present.itemType = 's';

        render(<FurnitureGiftOpeningView />);

        expect(document.querySelector('.octane-gift-currency-icon')).toBeNull();
        expect(screen.getAllByRole('button')).toHaveLength(2);

        present.placedItemId = -1;
        present.itemType = null;
        present.text = 'hi';
    });
});

describe('gift contents put in the room', () => {
    afterEach(() => {
        cleanup();
        present.placedItemId = -1;
        present.placedItemType = null;
        present.placedInRoom = false;
        present.itemType = null;
    });

    it.each([
        ['s', RoomObjectCategory.FLOOR],
        ['i', RoomObjectCategory.WALL]
    ])('picks a %s item up again with "put in inventory"', (type, category) => {
        const pickup = vi.fn();

        vi.mocked(GetRoomEngine).mockReturnValue({ processRoomObjectOperation: pickup } as unknown as ReturnType<typeof GetRoomEngine>);
        present.onClose.mockClear();
        present.placedItemId = 12;
        present.placedItemType = type;
        present.itemType = type;
        present.placedInRoom = true;

        render(<FurnitureGiftOpeningView />);
        // Texts are empty under the test localization: the action row is put in inventory, keep in room, give back.
        const [putInInventory] = screen.getAllByRole('button').filter((button) => button.classList.contains('w-full'));

        fireEvent.click(putInInventory);

        expect(pickup).toHaveBeenCalledWith(12, category, RoomObjectOperationType.OBJECT_PICKUP);
        expect(present.onClose).toHaveBeenCalled();
        vi.mocked(GetRoomEngine).mockRestore();
    });
});

describe('gift contents put in the inventory', () => {
    afterEach(() => {
        cleanup();
        present.placedItemId = -1;
        present.itemType = null;
        inventory.groupItems = [];
        inventory.attemptItemPlacement.mockClear();
    });

    it('places furni the inventory lists under its negated (from a gift) id', () => {
        const item = { id: -9 };
        const group = { getItemById: (id: number) => (id === item.id ? item : null) };

        inventory.groupItems = [group];
        present.placedItemId = 9;
        present.itemType = 's';

        render(<FurnitureGiftOpeningView />);
        // Texts are empty under the test localization: the action row is place in room, give back.
        const [place] = screen.getAllByRole('button').filter((button) => button.classList.contains('w-full'));

        fireEvent.click(place);

        expect(inventory.attemptItemPlacement).toHaveBeenCalledWith(group);
    });
});

describe('gift with a floor, wallpaper or landscape', () => {
    it('offers nothing to place: it is in the inventory', () => {
        present.placedItemId = 9;
        present.itemType = 'i';
        present.isSpaces = true;

        render(<FurnitureGiftOpeningView />);

        expect(screen.getAllByRole('button')).toHaveLength(1);

        cleanup();
        present.placedItemId = -1;
        present.itemType = null;
        present.isSpaces = false;
    });
});
