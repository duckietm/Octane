/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    sent: [] as { name: string; args: unknown[] }[],
    owner: 1,
    className: 'wf_storage_furni',
    bubble: vi.fn()
}));

vi.mock('../../../../../api/utils/LocalizeText', () => ({ LocalizeText: (key: string) => key }));

vi.mock('../../../../../hooks', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useNotificationActions: () => ({ showSingleBubble: h.bubble }),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => h.handlers.set(type, handler),
    usePurse: () => ({ getCurrencyAmount: () => 1000 })
}));
vi.mock('../../../../../common/layout/LayoutFurniImageView', () => ({ LayoutFurniImageView: () => <i data-testid="furni-picture" /> }));
vi.mock('../../../../../hooks/wired-tools/useWiredToolsState', () => ({ useWiredToolsState: () => ({ roomSettings: { canInspect: true, canModify: true } }) }));

const stuff: Record<string, string> = { chest_name: 'Dune chest', chest_desc: 'Take one', capacity: '500', is_wired_enabled: '1' };

vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../api')>()),
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    GetRoomSession: () => ({ isRoomOwner: true, roomId: 1 }),
    SendMessageComposer: (composer: { constructor: { name: string }; args: unknown[] }) => h.sent.push({ name: composer.constructor.name, args: composer.args })
}));

vi.mock('@octane/renderer', async (importOriginal) => {
    const original = await importOriginal<Record<string, unknown>>();
    // One object, as the renderer keeps its snapshot until the player data changes.
    const sessionUser = { userId: 1 };
    const event = (name: string) => Object.defineProperty(class {}, 'name', { value: name });
    const composer = (name: string) =>
        Object.defineProperty(
            class {
                args: unknown[];
                constructor(...args: unknown[]) {
                    this.args = args;
                }
            },
            'name',
            { value: name }
        );
    const composers = [
        'ChestOpenComposer',
        'ChestCloseComposer',
        'ChestSaveNotificationsComposer',
        'ChestSaveOptionsComposer',
        'ChestSaveSettingsComposer',
        'ChestStartDepositComposer',
        'ChestUpgradeCapacityComposer',
        'ChestWithdrawAllComposer',
        'ChestWithdrawCoinsComposer',
        'ChestWithdrawFurniComposer',
        'FurnitureListComposer'
    ];
    const events = [
        'ChestOpenEvent',
        'ChestCoinsEvent',
        'ChestFurniChunkEvent',
        'ChestFurniDeltaEvent',
        'ChestUpgradeResultEvent',
        'ChestSettingsUpdatedEvent',
        'FurnitureFloorUpdateEvent',
        'FurnitureDataEvent'
    ];

    return {
        ...original,
        ...Object.fromEntries(composers.map((name) => [name, composer(name)])),
        ...Object.fromEntries(events.map((name) => [name, event(name)])),
        GetSessionDataManager: () => ({
            userId: 1,
            getUserDataSnapshot: () => sessionUser,
            getFloorItemData: () => ({ name: 'Throne', className: h.className }),
            getWallItemData: () => ({ name: 'Poster' })
        }),
        GetRoomEngine: () => ({
            getFurnitureFloorIconUrl: () => 'icon.png',
            getFurnitureWallIconUrl: () => 'icon.png',
            getRoomObject: () => ({
                model: {
                    getValue: (key: string) =>
                        key.includes('FURNITURE_DATA') ? stuff : key.includes('OWNER') ? h.owner : key.includes('TYPE_ID') ? 5 : undefined
                }
            })
        })
    };
});

import * as R from '@octane/renderer';
import { DESKTOP_LAYOUT } from '../../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../../state/handheldStore';
import { FurnitureChestView } from '../FurnitureChestView';

const parser = (value: unknown) => ({ getParser: () => value });
const fire = (type: unknown, value: unknown) => act(() => h.handlers.get(type)?.(parser(value)));
const openCoins = () => {
    fire(R.ChestOpenEvent, { chestId: 9 });
    fire(R.ChestCoinsEvent, { chestId: 9, coins: 240, isUpdate: false });
};
const openFurni = () => {
    fire(R.ChestOpenEvent, { chestId: 9 });
    fire(R.ChestFurniChunkEvent, {
        chestId: 9,
        fragmentNo: 0,
        totalFragments: 1,
        items: [
            { inventoryId: 1, wallItem: false, baseItemId: 100, legacyPosterId: '', specialType: 1, stuffData: {} },
            { inventoryId: 2, wallItem: false, baseItemId: 100, legacyPosterId: '', specialType: 1, stuffData: {} },
            { inventoryId: 3, wallItem: false, baseItemId: 200, legacyPosterId: '', specialType: 1, stuffData: {} }
        ]
    });
};
const sheetBar = () => document.querySelector('.octane-handheld-fd-sheet__bar') as HTMLElement;

beforeEach(() => {
    h.sent = [];
    h.owner = 1;
    h.className = 'wf_storage_furni';
    h.bubble.mockClear();
    stuff.is_wired_enabled = '1';
    stuff.locked = '0';
    act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
});

afterEach(() => {
    cleanup();
    h.handlers.clear();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('wired chest on a phone', () => {
    it('keeps the desktop window when not on a phone', () => {
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
        render(<FurnitureChestView />);
        openCoins();

        expect(document.querySelector('.octane-widget-chest')).not.toBeNull();
        expect(screen.queryByTestId('handheld-chest')).toBeNull();
    });

    it('shows a chosen capacity of 0 as 0, not as the maximum', () => {
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
        stuff.capacity = '0';

        try {
            render(<FurnitureChestView />);
            openCoins();

            expect(document.querySelector<HTMLInputElement>('.octane-chest__capacity-input')?.value).toBe('0');
        } finally {
            stuff.capacity = '500';
        }
    });

    it('opens as a sheet and withdraws coins with the desktop packet', () => {
        render(<FurnitureChestView />);
        openCoins();

        expect(screen.getByTestId('handheld-chest')).toBeInTheDocument();
        expect(screen.getByText('240')).toBeInTheDocument();
        expect(h.sent.map((entry) => entry.name)).toEqual(['ChestOpenComposer']);

        fireEvent.change(screen.getByRole('textbox', { name: 'wiredchests.withdraw' }), { target: { value: '25' } });
        fireEvent.click(screen.getByRole('button', { name: 'wiredchests.withdraw' }));

        expect(h.sent.at(-1)).toEqual({ name: 'ChestWithdrawCoinsComposer', args: [9, 25] });
    });

    it('shows furni as tiles, withdraws the chosen kind and asks before withdrawing everything', () => {
        render(<FurnitureChestView />);
        openFurni();

        const tiles = screen.getAllByRole('button', { name: 'Throne' });
        expect(tiles).toHaveLength(2);
        expect(tiles[0]).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(tiles[1]);
        expect(tiles[1]).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(screen.getByRole('button', { name: 'wiredchests.withdraw' }));
        expect(h.sent.at(-1)).toEqual({ name: 'ChestWithdrawFurniComposer', args: [9, false, 200, '', 1] });

        fireEvent.click(within(sheetBar()).getByRole('button', { name: 'wiredchests.withdraw_all' }));
        const confirm = screen.getByTestId('handheld-chest-withdraw-all');
        fireEvent.click(within(confirm).getByRole('button', { name: 'wiredchests.withdraw_all.confirm.yes' }));

        expect(h.sent.at(-1)).toEqual({ name: 'ChestWithdrawAllComposer', args: [9] });
        expect(screen.queryByTestId('handheld-chest-withdraw-all')).toBeNull();
    });

    it('opens the settings as a page with Back, and saves them with the desktop packet', () => {
        render(<FurnitureChestView />);
        openCoins();

        fireEvent.click(screen.getByRole('button', { name: 'wiredchests.settings.button' }));
        expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
        expect(screen.getByDisplayValue('Dune chest')).toBeInTheDocument();

        fireEvent.change(screen.getByDisplayValue('Dune chest'), { target: { value: 'Oasis' } });
        fireEvent.click(within(sheetBar()).getByRole('button', { name: 'wiredchests.ready' }));
        expect(h.sent.at(-1)).toEqual({ name: 'ChestSaveSettingsComposer', args: [9, 'Oasis', 'Take one', false, false, 0, 0, 1, true] });

        fireEvent.click(screen.getByRole('button', { name: 'Back' }));
        expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
        expect(screen.getByText('240')).toBeInTheDocument();
    });

    it('locks at once for the owner, confirms for the room owner, and hides the owner buttons from somebody else', () => {
        render(<FurnitureChestView />);
        openCoins();

        fireEvent.click(screen.getByRole('checkbox', { name: 'Lock this chest' }));
        expect(screen.queryByTestId('handheld-chest-lock')).toBeNull();
        expect(h.sent.at(-1)).toEqual({ name: 'ChestSaveOptionsComposer', args: [9, true, false, 500] });

        cleanup();
        h.owner = 2;
        render(<FurnitureChestView />);
        openCoins();

        expect(screen.getByRole('button', { name: 'wiredchests.settings.button' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'wiredchests.upgrade_capacity' })).toBeDisabled();
    });

    it('says goodbye to the server when the sheet is closed', () => {
        render(<FurnitureChestView />);
        openCoins();

        fireEvent.click(screen.getAllByRole('button', { name: 'generic.close' })[0]);

        expect(screen.queryByTestId('handheld-chest')).toBeNull();
        expect(h.sent.at(-1)).toEqual({ name: 'ChestCloseComposer', args: [9] });
    });

    it('asks the owner before unlocking', () => {
        stuff.locked = '1';
        render(<FurnitureChestView />);
        openCoins();

        fireEvent.click(screen.getByRole('checkbox', { name: 'Lock this chest' }));
        const before = h.sent.length;
        fireEvent.click(within(screen.getByTestId('handheld-chest-lock')).getByRole('button', { name: 'wiredchests.ready' }));

        expect(h.sent).toHaveLength(before + 1);
        expect(h.sent.at(-1)).toEqual({ name: 'ChestSaveOptionsComposer', args: [9, false, false, 500] });
    });

    it('buys an upgrade once, says how it went and closes the page', () => {
        render(<FurnitureChestView />);
        openCoins();
        fireEvent.click(screen.getByRole('button', { name: 'wiredchests.upgrade_capacity' }));

        const buy = within(sheetBar()).getByRole('button', { name: 'wiredchests.upgrade.buy' });
        fireEvent.click(buy);
        expect(h.sent.at(-1)).toEqual({ name: 'ChestUpgradeCapacityComposer', args: [9, 1] });
        expect(buy).toBeDisabled();

        fire(R.ChestUpgradeResultEvent, { chestId: 9, successful: true, resultCode: 0 });
        expect(h.bubble).toHaveBeenLastCalledWith('The capacity of the chest has been upgraded.', 'info');
        expect(screen.queryByRole('button', { name: 'wiredchests.upgrade.buy' })).toBeNull();

        fire(R.ChestUpgradeResultEvent, { chestId: 9, successful: false, resultCode: 5 });
        expect(h.bubble).toHaveBeenLastCalledWith('The chest could not be upgraded: Error 5', 'info');
    });

    it('turns the upgrade of a starter chest off and says why', () => {
        h.className = 'wf_storage_coins_starter';
        render(<FurnitureChestView />);
        openCoins();

        expect(screen.getByRole('button', { name: 'wiredchests.upgrade_capacity' })).toBeDisabled();
        expect(screen.getByText('A starter chest cannot be upgraded.')).toBeInTheDocument();
    });

    it.each([true, false])('shows the used count of a normal chest without a capacity field (phone %s)', (phone) => {
        if (!phone) act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
        stuff.is_wired_enabled = '0';
        render(<FurnitureChestView />);
        openCoins();

        expect(screen.getByText('Used capacity: 240')).toBeInTheDocument();
        expect(screen.queryByDisplayValue('500')).toBeNull();
    });

    it('keeps the amount to withdraw when another furni is chosen', () => {
        render(<FurnitureChestView />);
        openFurni();
        fireEvent.change(screen.getByRole('textbox', { name: 'wiredchests.withdraw' }), { target: { value: '7' } });
        fireEvent.click(screen.getAllByRole('button', { name: 'Throne' })[1]);

        expect(screen.getByRole('textbox', { name: 'wiredchests.withdraw' })).toHaveValue('7');
    });

    it('shows every furni again when the search bar goes away', () => {
        const items = Array.from({ length: 31 }, (_, index) => ({
            inventoryId: index + 1,
            wallItem: false,
            baseItemId: 100 + index,
            legacyPosterId: '',
            specialType: 1,
            stuffData: {}
        }));

        render(<FurnitureChestView />);
        fire(R.ChestOpenEvent, { chestId: 9 });
        fire(R.ChestFurniChunkEvent, { chestId: 9, fragmentNo: 0, totalFragments: 1, items });

        const search = screen.getByRole('searchbox');
        fireEvent.change(search, { target: { value: 'nothing' } });
        fireEvent.keyDown(search, { key: 'Enter' });
        expect(screen.queryAllByRole('button', { name: 'Throne' })).toHaveLength(0);

        fire(R.ChestFurniDeltaEvent, { chestId: 9, removedIds: [1], added: [] });
        expect(screen.queryByRole('searchbox')).toBeNull();
        expect(screen.getAllByRole('button', { name: 'Throne' })).toHaveLength(30);
    });

    it('draws the hotel rules with their links into the wired menu', () => {
        render(<FurnitureChestView />);
        openCoins();
        fireEvent.click(screen.getByRole('button', { name: 'About locking' }));

        const link = within(screen.getByTestId('handheld-chest-lock-info')).getByText('Wired menu');
        expect(link.getAttribute('href')).toBe('#octane-event:wiredmenu/open/chests');
    });
});
