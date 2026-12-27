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
    SendMessageComposer: (composer: unknown) => mocks.send(composer)
}));
vi.mock('../notification', () => ({
    useNotificationActions: () => ({ showSingleBubble: mocks.bubble, simpleAlert: vi.fn(), showConfirm: vi.fn() })
}));

import { ClaimCollectionRewardComposer, CollectibleMintResultEvent, CollectibleWalletsEvent } from '@octane/renderer';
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
});
