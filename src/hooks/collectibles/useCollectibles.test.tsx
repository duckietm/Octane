import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    bubble: vi.fn(),
    send: vi.fn(),
    handlers: new Map<unknown, (event: unknown) => void>()
}));

vi.mock('@/state/useSharedHook', () => ({
    createSharedFieldsHook: (hook: () => unknown) => () => hook(),
    registerSharedHook: () => undefined,
    useSharedHook: (hook: () => unknown) => hook()
}));
vi.mock('../events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
        mocks.handlers.set(type, handler);
    },
    useOctaneEvent: () => undefined
}));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GetConfigurationValue: (key: string, fallback: unknown) => (key === 'collectibles.transfer.enabled' || key === 'collectibles.enabled' ? true : fallback),
    SendMessageComposer: (composer: unknown) => mocks.send(composer)
}));
vi.mock('../notification', () => ({
    useNotificationActions: () => ({ showSingleBubble: mocks.bubble, simpleAlert: vi.fn(), showConfirm: vi.fn() })
}));

import {
    ActivityPointNotificationMessageEvent,
    ClaimCollectionRewardComposer,
    CollectibleMintResultEvent,
    CollectiblesInventoryUpdateEvent,
    CollectibleWalletsEvent,
    GetCollectibleTransferFeeComposer
} from '@octane/renderer';
import { useCollectibles } from './useCollectibles';

const dispatch = async (type: unknown, parser: Record<string, unknown>) => {
    await act(async () => mocks.handlers.get(type)?.({ getParser: () => parser }));
};

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.handlers.clear();
});

describe('useCollectibles notices', () => {
    it('asks for patience when a set reward is claimed', async () => {
        const { result } = renderHook(() => useCollectibles());

        await act(async () => result.current.claimCollection('toys', false));
        expect(mocks.bubble).not.toHaveBeenCalled();

        await dispatch(CollectibleWalletsEvent, { collectorWallet: 'w', wallets: ['w'] });
        mocks.send.mockClear();
        await act(async () => result.current.claimCollection('toys', false));

        expect(mocks.send).toHaveBeenCalledWith(expect.any(ClaimCollectionRewardComposer));
        expect(mocks.bubble).toHaveBeenCalledTimes(1);
        expect(mocks.bubble.mock.calls[0][0]).toBe('Please wait while we process your reward');
    });

    it('says whether collecting a relic worked', async () => {
        renderHook(() => useCollectibles());

        await dispatch(CollectibleMintResultEvent, { result: 1 });
        await dispatch(CollectibleMintResultEvent, { result: 0 });

        expect(mocks.bubble.mock.calls.map(([message]) => message)).toEqual(['Collected successfully', 'Collecting failed']);
    });

    it('follows emeralds and silver changed elsewhere in the hotel', async () => {
        const { result } = renderHook(() => useCollectibles());

        await dispatch(ActivityPointNotificationMessageEvent, { type: 1001, amount: 70 });
        await dispatch(ActivityPointNotificationMessageEvent, { type: 1000, amount: 900 });
        await dispatch(ActivityPointNotificationMessageEvent, { type: 5, amount: 3 });

        expect(result.current.emeralds).toBe(70);
        expect(result.current.silver).toBe(900);
    });

    it('asks for the transfer fee each time the tab opens and when the collection changes', async () => {
        const { result } = renderHook(() => useCollectibles());
        const asked = () => mocks.send.mock.calls.filter(([composer]) => composer instanceof GetCollectibleTransferFeeComposer).length;

        await act(async () => result.current.openHub());
        await act(async () => result.current.setCurrentTab('transfer'));
        expect(asked()).toBe(1);

        await dispatch(CollectiblesInventoryUpdateEvent, { added: [], removed: [], products: new Map() });
        expect(asked()).toBe(2);

        await act(async () => result.current.setCurrentTab('shop'));
        await act(async () => result.current.setCurrentTab('transfer'));
        expect(asked()).toBe(3);
    });
});
