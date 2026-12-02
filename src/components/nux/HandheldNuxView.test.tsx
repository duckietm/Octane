import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';

const nux = vi.hoisted(() => ({
    dialogs: {
        oldUserOffer: true,
        acceptOldUserOffer: vi.fn(),
        neverAgainOldUserOffer: vi.fn(),
        giftSteps: [
            {
                dayIndex: 0,
                stepIndex: 0,
                options: [
                    { thumbnailUrl: 'gift_a.png', products: [{ itemName: 'chair', extraInfo: 'Chair' }] },
                    { thumbnailUrl: null, products: [{ itemName: 'lamp', extraInfo: 'Lamp' }] }
                ]
            }
        ] as unknown,
        giftStep: 0,
        selectGift: vi.fn(),
        lobbyOffer: true,
        hideLobbyOffer: vi.fn()
    },
    showConfirm: vi.fn(),
    createLinkEvent: vi.fn()
}));

vi.mock('../../hooks', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useNuxDialogs: () => nux.dialogs,
    useNotificationActions: () => ({ showConfirm: nux.showConfirm }),
    useHelpBubbles: () => ({ current: null, isLast: true, closeBubble: vi.fn(), skipBubble: vi.fn() })
}));
vi.mock('@octane/renderer', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), CreateLinkEvent: nux.createLinkEvent }));

const { NuxView } = await import('./NuxView');
const { HandheldNuxView } = await import('./HandheldNuxView');

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

describe('new user offers on a phone', () => {
    beforeEach(() => {
        for (const spy of [nux.dialogs.acceptOldUserOffer, nux.dialogs.selectGift, nux.dialogs.hideLobbyOffer, nux.showConfirm, nux.createLinkEvent])
            spy.mockClear();
    });

    afterEach(() => {
        cleanup();
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    it('renders each offer as a card and hands every button to its handler', () => {
        const handlers = {
            onAcceptOldUserOffer: vi.fn(),
            onRejectOldUserOffer: vi.fn(),
            onSelectGift: vi.fn(),
            onHideLobbyOffer: vi.fn(),
            onGoToLobby: vi.fn()
        };

        render(
            <HandheldNuxView
                giftStep={{
                    title: 'Choose a gift',
                    options: [
                        { name: 'Chair', thumbnail: '/lib/gift_a.png' },
                        { name: 'Lamp', thumbnail: '' }
                    ]
                }}
                library="/lib/"
                lobbyOffer
                oldUserOffer
                {...handlers}
            />
        );

        const oldUser = within(screen.getByTestId('handheld-nux-old-user'));

        fireEvent.click(oldUser.getByRole('button', { name: 'No thanks!' }));
        fireEvent.click(oldUser.getByRole('button', { name: 'Close' }));
        expect(handlers.onRejectOldUserOffer).toHaveBeenCalledTimes(2);
        fireEvent.click(oldUser.getByRole('button', { name: 'Verify and get gifts' }));
        expect(handlers.onAcceptOldUserOffer).toHaveBeenCalled();

        const gifts = within(screen.getByTestId('handheld-nux-gifts'));

        expect(gifts.getByRole('dialog', { name: 'Choose a gift' })).toBeInTheDocument();
        expect(gifts.queryByRole('button', { name: 'Close' })).toBeNull();
        fireEvent.click(gifts.getByRole('button', { name: 'Get this: Lamp' }));
        expect(handlers.onSelectGift).toHaveBeenCalledWith(1);

        const lobby = within(screen.getByTestId('handheld-nux-lobby'));

        fireEvent.click(lobby.getByRole('button', { name: 'Go to the room!' }));
        expect(handlers.onGoToLobby).toHaveBeenCalled();
        fireEvent.click(lobby.getByRole('button', { name: 'Close' }));
        expect(handlers.onHideLobbyOffer).toHaveBeenCalled();
    });

    it('takes the phone branch with the packets and links of the desktop', () => {
        phone();
        render(<NuxView />);

        const oldUser = within(screen.getByTestId('handheld-nux-old-user'));

        fireEvent.click(oldUser.getByRole('button', { name: 'Verify and get gifts' }));
        expect(nux.dialogs.acceptOldUserOffer).toHaveBeenCalled();
        fireEvent.click(oldUser.getByRole('button', { name: 'No thanks!' }));
        expect(nux.showConfirm).toHaveBeenCalledWith(
            expect.any(String),
            nux.dialogs.neverAgainOldUserOffer,
            expect.any(Function),
            null,
            null,
            expect.any(String)
        );

        const gifts = within(screen.getByTestId('handheld-nux-gifts'));

        fireEvent.click(gifts.getByRole('button', { name: 'Get this: Chair' }));
        expect(nux.dialogs.selectGift).toHaveBeenCalledWith(0);

        const lobby = within(screen.getByTestId('handheld-nux-lobby'));

        fireEvent.click(lobby.getByRole('button', { name: 'Go to the room!' }));
        expect(nux.createLinkEvent).toHaveBeenCalledWith('navigator/goto/predefined_noob_lobby');
        fireEvent.click(lobby.getByRole('button', { name: 'Close' }));
        expect(nux.dialogs.hideLobbyOffer).toHaveBeenCalled();
    });

    it('keeps the desktop windows when not on a phone', () => {
        render(<NuxView />);

        expect(screen.queryByTestId('handheld-nux-old-user')).toBeNull();
        expect(screen.getAllByRole('button', { name: 'Get this' })).toHaveLength(2);
    });
});
