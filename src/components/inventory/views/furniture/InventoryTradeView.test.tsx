import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ sent: [] as unknown[], groups: [] as unknown[] }));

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
vi.mock('../../../../hooks', () => ({
    useInventoryTrade: () => ({
        ownUser: { accepts: false, userItems: { length: 0, getValue: () => null, getValues: () => [], getWithIndex: () => null } },
        otherUser: { accepts: false, userItems: { length: 0, getValues: () => [], getWithIndex: () => null } },
        groupItems: h.groups,
        tradeState: 1,
        progressTrade: vi.fn(),
        removeItem: vi.fn(),
        setTradeState: vi.fn()
    }),
    useNotificationActions: () => ({ simpleAlert: vi.fn() })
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
});
