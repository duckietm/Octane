/* @vitest-environment jsdom */
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ open: null as ((event: unknown) => void) | null, sendMessage: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    AddSpamWallPostItMessageComposer: class {},
    RequestSpamWallPostItMessageEvent: class {}
}));
vi.mock('../../../../api', () => ({ SendMessageComposer: mocks.sendMessage }));
vi.mock('../../../../api/room/stickieText', () => ({ clampStickieText: (text: string) => text }));
vi.mock('../../../events', () => {
    const listen = (_type: unknown, handler: (event: unknown) => void) => {
        mocks.open = handler;
    };

    return { useMessageEvent: listen, useOctaneEvent: listen };
});

vi.mock('../../../inventory', () => ({ useInventoryFurni: () => ({ getWallItemById: () => null }) }));

import { useFurnitureSpamWallPostItWidget } from './useFurnitureSpamWallPostItWidget';

beforeEach(() => mocks.sendMessage.mockClear());
afterEach(cleanup);

it('posts the note when it is closed', () => {
    const { result } = renderHook(() => useFurnitureSpamWallPostItWidget());

    act(() => result.current.onClose());
    expect(mocks.sendMessage).toHaveBeenCalledTimes(1);
});

it('throws the note away with the bin', () => {
    const { result } = renderHook(() => useFurnitureSpamWallPostItWidget());

    act(() => mocks.open?.({ getParser: () => ({ itemId: 8, location: ':w=1,1' }) }));
    expect(result.current.objectId).toBe(8);
    act(() => result.current.discard());
    expect(mocks.sendMessage).not.toHaveBeenCalled();
    expect(result.current.objectId).toBe(-1);
});
