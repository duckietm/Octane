import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    sent: [] as unknown[],
    groups: [] as unknown[],
    ownItemCount: 0,
    alerts: 0,
    tradeState: 1,
    removed: [] as unknown[],
    ownItems: [] as unknown[],
    otherCredits: 0
}));

vi.mock('@octane/renderer', async (importOriginal) => {
    class Composer {
        public args: unknown[];

        public constructor(...args: unknown[]) {
            this.args = args;
        }
    }

    return {
        ...(await importOriginal<object>()),
        TradingListAddItemComposer: class TradingListAddItemComposer extends Composer {},
        TradingListAddItemsComposer: class TradingListAddItemsComposer extends Composer {}
    };
});
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../api')>()),
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: (composer: unknown) => h.sent.push(composer)
}));
vi.mock('../../../../api/utils', async (importOriginal) => ({ ...(await importOriginal<object>()), LocalizeText: (key: string) => key }));
vi.mock('../../../../hooks', () => ({
    useInventoryTrade: () => ({
        ownUser: {
            accepts: false,
            itemCount: h.ownItemCount,
            userItems: {
                length: h.ownItems.length,
                getValue: () => null,
                getValues: () => h.ownItems,
                getWithIndex: (index: number) => h.ownItems[index] ?? null
            }
        },
        otherUser: { accepts: false, creditsCount: h.otherCredits, userItems: { length: 0, getValues: () => [], getWithIndex: () => null } },
        groupItems: h.groups,
        tradeState: h.tradeState,
        countdown: 2,
        progressTrade: vi.fn(),
        removeItem: (item: unknown) => h.removed.push(item)
    }),
    useNotificationActions: () => ({ simpleAlert: () => (h.alerts += 1) })
}));
vi.mock('./InventoryFurnitureSearchView', () => ({
    InventoryFurnitureSearchView: ({ groupItems, setGroupItems }: { groupItems: unknown[]; setGroupItems: (items: unknown[]) => void }) => {
        useEffect(() => setGroupItems(groupItems), [groupItems, setGroupItems]);

        return null;
    }
}));

import { TradingListAddItemComposer } from '@octane/renderer';
import { InventoryTradeView } from './InventoryTradeView';

const stack = (id: number, unlocked: number) => ({
    type: id,
    isGroupable: true,
    name: `stack ${id}`,
    iconUrl: '',
    stuffData: { uniqueNumber: 0 },
    getUnlockedCount: () => unlocked,
    getTotalCount: () => 1,
    getTradeItems: () => (unlocked ? [{ id, isGroupable: false, isWallItem: false, type: 1, category: 1, stuffData: null }] : [])
});

afterEach(() => {
    cleanup();
    h.sent.length = 0;
    h.ownItemCount = 0;
    h.alerts = 0;
    h.tradeState = 1;
    h.removed.length = 0;
    h.ownItems = [];
    h.otherCredits = 0;
});

describe('trade window inventory grid', () => {
    it('double-clicking a fully locked stack offers nothing, not the stack selected before', () => {
        h.groups = [stack(10, 1), stack(20, 0)];

        const { container } = render(<InventoryTradeView cancelTrade={vi.fn()} />);
        const tiles = container.querySelectorAll('.layout-grid-item');

        act(() => fireEvent.click(tiles[0]));
        act(() => fireEvent.doubleClick(tiles[1]));

        expect(h.sent).toHaveLength(0);
    });

    it('double-clicking a stack offers one item of that stack', () => {
        h.groups = [stack(10, 1), stack(20, 1)];

        const { container } = render(<InventoryTradeView cancelTrade={vi.fn()} />);
        const tiles = container.querySelectorAll('.layout-grid-item');

        act(() => fireEvent.click(tiles[0]));
        act(() => fireEvent.doubleClick(tiles[1]));

        expect(h.sent).toHaveLength(1);
        expect(h.sent[0]).toBeInstanceOf(TradingListAddItemComposer);
        expect((h.sent[0] as { args: unknown[] }).args).toEqual([20]);
    });

    // An offer hands the grid new copies of the changed stacks: the selection kept the old copy and lost its highlight.
    it('keeps the selected stack selected when the list hands over a new copy of it', () => {
        h.groups = [stack(10, 2), stack(20, 1)];

        const { container, rerender } = render(<InventoryTradeView cancelTrade={vi.fn()} />);

        act(() => fireEvent.click(container.querySelectorAll('.layout-grid-item')[1]));

        h.groups = [stack(10, 2), stack(20, 1)];
        rerender(<InventoryTradeView cancelTrade={vi.fn()} />);

        const tiles = container.querySelectorAll('.layout-grid-item');

        expect(tiles[1].className).toContain('active');
        expect(tiles[0].className).not.toContain('active');
    });

    // The server drops an offer that would take one side past 1500 items, without a word.
    it('refuses an offer that would pass 1500 items and says so', () => {
        h.ownItemCount = 1500;
        h.groups = [stack(10, 1)];

        const { container } = render(<InventoryTradeView cancelTrade={vi.fn()} />);

        act(() => fireEvent.doubleClick(container.querySelectorAll('.layout-grid-item')[0]));

        expect(h.sent).toHaveLength(0);
        expect(h.alerts).toBe(1);
    });

    it('takes an item back with one click', () => {
        h.groups = [];
        const offered = { ...stack(30, 1), category: 1, isWallItem: false };
        h.ownItems = [offered];

        const { container } = render(<InventoryTradeView cancelTrade={vi.fn()} />);

        act(() => fireEvent.click(container.querySelectorAll('.layout-grid-item')[0]));

        expect(h.removed).toEqual([offered]);
    });

    it('greys out a furni that can not be traded', () => {
        h.groups = [{ ...stack(10, 1), getTradeItems: () => [] }];

        const { container } = render(<InventoryTradeView cancelTrade={vi.fn()} />);
        const tile = container.querySelector('.layout-grid-item');

        act(() => fireEvent.click(tile));

        expect(tile.className).toContain('opacity-50');
        expect(tile.className).not.toContain('is-grid-active');
    });

    it('warns to check the items and asks to confirm', () => {
        h.groups = [];
        h.tradeState = 3;

        const { container, rerender } = render(<InventoryTradeView cancelTrade={vi.fn()} />);
        const info = () => container.querySelector('.octane-trade-info-text').textContent;

        expect(info()).toBe('inventory.trading.info.confirm');
        expect(container.textContent).toContain('inventory.trading.confirm');

        h.tradeState = 1;
        rerender(<InventoryTradeView cancelTrade={vi.fn()} />);
        expect(info()).toBe('inventory.trading.info.add');
    });

    it('shows the coins the credit furni of the other side are worth', () => {
        h.groups = [];
        h.otherCredits = 50;

        const { container } = render(<InventoryTradeView cancelTrade={vi.fn()} />);
        const tiles = [...container.querySelectorAll('.layout-grid-item')];

        expect(tiles.filter((tile) => tile.textContent === '50')).toHaveLength(1);
    });
});
