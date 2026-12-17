/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ handlers: new Map<unknown, (event: unknown) => void>(), send: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    CancelMysteryBoxWaitMessageEvent: class {},
    GotMysteryBoxPrizeMessageEvent: class {},
    ShowMysteryBoxWaitMessageEvent: class {},
    MysteryBoxWaitingCanceledMessageComposer: class {
        constructor(readonly ownerId: number) {}
    }
}));

vi.mock('../../../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: mocks.send }));

vi.mock('../../../../hooks', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.handlers.set(type, handler),
    useUserDataSnapshot: () => ({ userId: 5 })
}));

vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => false }));

import { ShowMysteryBoxWaitMessageEvent } from '@octane/renderer';
import { FurnitureMysteryBoxOpenDialogView } from './FurnitureMysteryBoxOpenDialogView';

describe('FurnitureMysteryBoxOpenDialogView', () => {
    afterEach(() => {
        cleanup();
        mocks.handlers.clear();
        mocks.send.mockClear();
    });

    it('cancels the wait for the box it opened, even after another furni was clicked', () => {
        const { rerender } = render(<FurnitureMysteryBoxOpenDialogView ownerId={5} />);

        act(() => mocks.handlers.get(ShowMysteryBoxWaitMessageEvent)?.({}));
        rerender(<FurnitureMysteryBoxOpenDialogView ownerId={9} />);

        fireEvent.click(screen.getAllByRole('button').at(-1) as HTMLElement);

        expect(mocks.send).toHaveBeenCalledTimes(1);
        expect(mocks.send.mock.calls[0][0].ownerId).toBe(5);
    });
});
