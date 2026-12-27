import { GetLocalizationManager, GetSessionDataManager } from '@octane/renderer';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInventoryFurni, useWiredTrading } from '../../../../hooks';
import { selectOption } from '../../../../test-utils/selectOption';
import { InventoryWiredTradeView } from './InventoryWiredTradeView';

vi.mock('../../../../hooks', () => ({ useInventoryFurni: vi.fn(), useWiredTrading: vi.fn() }));
vi.mock('../../../../hooks/inventory/useWiredTrading', () => ({
    WIRED_TRADING_STATE_ADDING_ITEMS: 1,
    WIRED_TRADING_STATE_COUNTDOWN: 2,
    WIRED_TRADING_STATE_CONFIRMING: 3,
    WIRED_TRADING_STATE_CONFIRMED: 4
}));
const CLASS_BY_TYPE: Record<number, string> = { 30: 'chair_basic', 90: 'CF_50_goldbar' };

const group = (type: number, name: string, ids: number[], extra: Record<string, unknown> = {}) => ({
    type,
    name,
    isWallItem: false,
    category: 1,
    iconUrl: `${name}.png`,
    stuffData: { uniqueNumber: 0, getLegacyString: () => '' },
    getUnlockedCount: () => ids.length,
    getTradeItems: (count: number) => ids.slice(0, count).map((id) => ({ id })),
    ...extra
});

const tableItem = (itemId: number, spriteId: number) => ({
    itemId,
    ref: itemId,
    spriteId,
    isWallItem: false,
    isGroupable: true,
    stuffData: { getLegacyString: () => '' }
});

const trading = (overrides: Record<string, unknown> = {}) => ({
    requirementType: 0,
    youGetText: '',
    layoutType: 'generic',
    giveRules: [],
    getRule: null,
    rulesType: 0,
    multiplier: 1,
    autoMultiplierMax: 0,
    showRequirements: false,
    setShowRequirements: vi.fn(),
    requirementsHighlight: 0,
    state: 1,
    canAccept: false,
    extra: 0,
    secondsLeft: 300,
    countdown: 0,
    offeredItems: [],
    offeredCredits: 0,
    rewardItems: [],
    rewardCredits: 0,
    offerItems: vi.fn(),
    withdrawItem: vi.fn(),
    progress: vi.fn(),
    cancel: vi.fn(),
    ...overrides
});

const setListNeeded = vi.fn();
const chair = group(30, 'Chair', [11, 12], { description: 'A basic seat' });
const goldBar = group(90, 'Gold bar', [21, 22, 23]);

afterEach(cleanup);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(GetSessionDataManager).mockReturnValue({
        getFloorItemData: (id: number) => ({ className: CLASS_BY_TYPE[id] ?? '' }),
        getWallItemData: () => null
    } as unknown as ReturnType<typeof GetSessionDataManager>);
    vi.mocked(useInventoryFurni).mockReturnValue({ groupItems: [chair, goldBar], setListNeeded } as unknown as ReturnType<typeof useInventoryFurni>);
});

describe('InventoryWiredTradeView', () => {
    it('asks for the furni list while it is open', () => {
        vi.mocked(useWiredTrading).mockReturnValue(trading() as unknown as ReturnType<typeof useWiredTrading>);

        const { unmount } = render(<InventoryWiredTradeView />);
        expect(setListNeeded).toHaveBeenLastCalledWith(true);

        unmount();
        expect(setListNeeded).toHaveBeenLastCalledWith(false);
    });

    it('a coin chest deposit offers credit furni from the inventory and shows the payment picture', () => {
        const state = trading({ offeredItems: [tableItem(21, 90), tableItem(22, 90)], offeredCredits: 100, canAccept: true });
        vi.mocked(useWiredTrading).mockReturnValue(state as unknown as ReturnType<typeof useWiredTrading>);

        const { container } = render(<InventoryWiredTradeView />);

        const items = container.querySelectorAll('.layout-grid-item');
        expect(items).toHaveLength(1);

        fireEvent.doubleClick(items[0]);
        expect(state.offerItems).toHaveBeenCalledWith([21]);

        // One slot for the two gold bars, with its count, and the table's totals.
        expect(container.querySelectorAll('.octane-wired-trade-slot.is-filled')).toHaveLength(1);
        expect(container.querySelector('.octane-wired-trade-slot-count')?.textContent).toBe('2');
        expect(container.querySelector('.octane-wired-trade-count.is-credits')?.textContent).toContain('100');

        // A deposit hands nothing back: AIR shows the payment picture instead of "you receive".
        expect(container.querySelector('.octane-wired-trade-offers.is-payment img')).not.toBeNull();
        expect(container.querySelector('.octane-wired-trade-offers.is-receive')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
        expect(state.progress).toHaveBeenCalled();
    });

    it('a furni chest deposit takes the chair, not the credit furni, and the offer button sends the amount', () => {
        const state = trading({ requirementType: 1 });
        vi.mocked(useWiredTrading).mockReturnValue(state as unknown as ReturnType<typeof useWiredTrading>);

        const { container } = render(<InventoryWiredTradeView />);
        const items = container.querySelectorAll('.layout-grid-item');
        expect(items).toHaveLength(1);

        fireEvent.click(items[0]);
        fireEvent.click(screen.getByRole('button', { name: 'Offer' }));
        expect(state.offerItems).toHaveBeenCalledWith([11]);

        // Accept waits for something on the table.
        expect(screen.getByRole('button', { name: 'Accept' })).toBeDisabled();
    });

    it('searches the name, the description and the chest name, and filters floor from wall', () => {
        const vase = group(31, 'Vase', [31], { description: 'Holds a red rose' });
        const chest = group(32, 'Box', [32], { description: 'Keeps things', stuffData: { uniqueNumber: 0, chestName: 'My roses', getLegacyString: () => '' } });
        const painting = group(33, 'Painting', [33], { isWallItem: true, description: 'A rose' });

        vi.mocked(useInventoryFurni).mockReturnValue({ groupItems: [chair, vase, chest, painting], setListNeeded } as unknown as ReturnType<
            typeof useInventoryFurni
        >);
        vi.mocked(useWiredTrading).mockReturnValue(trading({ requirementType: 2 }) as unknown as ReturnType<typeof useWiredTrading>);

        const { container } = render(<InventoryWiredTradeView />);
        const shown = () => container.querySelectorAll('.layout-grid-item').length;

        expect(shown()).toBe(4);
        fireEvent.change(screen.getByRole('textbox', { name: /search/i }), { target: { value: 'ROSE' } });
        expect(shown()).toBe(3);

        selectOption(screen.getByRole('combobox', { name: 'Category' }), 'Wall items');
        expect(shown()).toBe(1);
    });

    it('asks for coins with their picture, and writes the amount only above one', () => {
        const nodes = [
            { type: 0, amount: 5 },
            { type: 1, amount: 1, itemType: { isWallItem: false, typeId: 30, legacyPosterId: '' } }
        ];
        vi.mocked(useWiredTrading).mockReturnValue(
            trading({ showRequirements: true, requirementType: 4, giveRules: [{ nodes }] }) as unknown as ReturnType<typeof useWiredTrading>
        );

        const { container } = render(<InventoryWiredTradeView />);
        const [coins, furni] = container.querySelectorAll('.octane-wired-trade-node');

        expect(coins.textContent).toBe('5x');
        expect(coins.querySelector('img')).toHaveAttribute('alt', 'Coins');
        expect(furni.textContent).toBe('');
        expect(furni.querySelector('img')).toHaveAttribute('alt', 'chair_basic');
    });

    it('a contract with a reward shows what you receive, its coins as a tile, and one click takes an item back off the table', () => {
        const state = trading({
            requirementType: 4,
            giveRules: [{ nodes: [{ type: 1, amount: 1, itemType: { isWallItem: false, typeId: 30, legacyPosterId: '' } }] }],
            getRule: { nodes: [{ type: 0, amount: 5 }] },
            offeredItems: [tableItem(11, 30)],
            rewardCredits: 5
        });
        vi.mocked(useWiredTrading).mockReturnValue(state as unknown as ReturnType<typeof useWiredTrading>);

        const { container } = render(<InventoryWiredTradeView />);

        expect(container.querySelector('.octane-wired-trade-offers.is-receive')).not.toBeNull();
        expect(container.querySelector('.octane-wired-trade-offers.is-payment')).toBeNull();

        expect(container.querySelector('.octane-wired-trade-offers.is-receive .octane-wired-trade-slot-count')?.textContent).toBe('5');

        fireEvent.click(container.querySelector('.octane-wired-trade-offers.is-own .octane-wired-trade-slot.is-filled'));
        expect(state.withdrawItem).toHaveBeenCalledWith(11);
    });

    it("the requirements bubble draws AIR's bold text instead of showing its tags", () => {
        const texts: Record<string, string> = {
            'inventory.wired_trading.requirements.indicator.multi': 'Aan de vereisten moet %times% keer <b>(%amount%/%times%) worden voldaan</b>',
            'inventory.wired_trading.requirements.auto_mode_hint_payment': '<b>Let op: </b>Je kunt items blijven toevoegen. <i>(max %amount%x)</i>'
        };
        const stub = vi.mocked(GetLocalizationManager).getMockImplementation();
        vi.mocked(GetLocalizationManager).mockReturnValue({
            getValueWithParameters: (key: string, parameters: string[], replacements: string[]) =>
                (parameters ?? []).reduce((text, name, index) => text.split(`%${name}%`).join(replacements[index]), texts[key] ?? key)
        } as unknown as ReturnType<typeof GetLocalizationManager>);
        vi.mocked(useWiredTrading).mockReturnValue(
            trading({ showRequirements: true, requirementType: 4, rulesType: 1, multiplier: 3, extra: 1 }) as unknown as ReturnType<typeof useWiredTrading>
        );

        const { container, unmount } = render(<InventoryWiredTradeView />);
        const met = container.querySelector('.octane-wired-trade-bubble-met span');

        expect(met.textContent).toBe('Aan de vereisten moet 3 keer (1/3) worden voldaan');
        expect(met.querySelector('b')?.textContent).toBe('(1/3) worden voldaan');
        unmount();

        vi.mocked(useWiredTrading).mockReturnValue(
            trading({ showRequirements: true, requirementType: 4, rulesType: 2, autoMultiplierMax: 5 }) as unknown as ReturnType<typeof useWiredTrading>
        );
        const auto = render(<InventoryWiredTradeView />);
        const note = auto.container.querySelector('.octane-wired-trade-bubble-note');

        expect(note.textContent).toBe('Let op: Je kunt items blijven toevoegen. (max 5x)');
        expect(note.querySelector('b')).not.toBeNull();
        vi.mocked(GetLocalizationManager).mockImplementation(stub);
    });

    it('a trade without a timeout shows no time left', () => {
        vi.mocked(useWiredTrading).mockReturnValue(trading({ secondsLeft: -1 }) as unknown as ReturnType<typeof useWiredTrading>);
        const { container, unmount } = render(<InventoryWiredTradeView />);
        expect(container.querySelector('.octane-wired-trade-time')).toBeNull();
        unmount();

        vi.mocked(useWiredTrading).mockReturnValue(trading({ secondsLeft: 45 }) as unknown as ReturnType<typeof useWiredTrading>);
        expect(render(<InventoryWiredTradeView />).container.querySelector('.octane-wired-trade-time')?.textContent).toContain('0:45');
    });

    it("the requirements button opens AIR's bubble", () => {
        const state = trading({ showRequirements: true, requirementType: 1 });
        vi.mocked(useWiredTrading).mockReturnValue(state as unknown as ReturnType<typeof useWiredTrading>);

        render(<InventoryWiredTradeView />);

        expect(screen.getByRole('dialog').textContent).toContain('Any amount of furni');
        fireEvent.click(screen.getByRole('button', { name: 'Payment requirements' }));
        expect(state.setShowRequirements).toHaveBeenCalledWith(false);
    });
});
