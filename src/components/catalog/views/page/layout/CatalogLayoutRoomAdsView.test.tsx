import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ICatalogPage } from '../../../../../api';
import type { CatalogConfirmedPurchaseView } from '../../CatalogConfirmedPurchaseView';

type ConfirmedPurchaseProps = ComponentProps<typeof CatalogConfirmedPurchaseView>;

const state = vi.hoisted(() => ({
    sent: [] as unknown[],
    alerts: [] as string[],
    roomId: -1,
    setIsVisible: vi.fn(),
    handlers: new Map<unknown, (event: unknown) => void>()
}));

vi.mock('../../../../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../api')>()),
    GetRoomSession: () => ({ roomId: state.roomId }),
    LocalizeText: (key: string) => key,
    SendMessageComposer: (composer: unknown) => state.sent.push(composer)
}));

vi.mock('../../../../../hooks', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../../hooks')>()),
    useCatalogUiState: () => ({ setIsVisible: state.setIsVisible }),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => state.handlers.set(type, handler),
    useNavigatorData: () => ({ categories: [{ id: 1, name: 'cat.one', visible: true }] }),
    useNotificationActions: () => ({ simpleAlert: (message: string) => state.alerts.push(message) }),
    useRoomPromote: () => ({ promoteInformation: null, isExtended: false, setIsExtended: vi.fn() })
}));

vi.mock('../widgets/CatalogPriceDisplayWidgetView', () => ({
    CatalogPriceDisplayWidgetView: (props: { offer: { priceInCredits: number } }) => <span>{props.offer.priceInCredits} credits</span>
}));

const confirmedPurchase = vi.hoisted(() => ({ props: null as ConfirmedPurchaseProps | null }));

vi.mock('../../CatalogConfirmedPurchaseView', () => ({
    CatalogConfirmedPurchaseView: (props: ConfirmedPurchaseProps) => {
        confirmedPurchase.props = props;

        return <div data-testid="ad-confirm" />;
    }
}));

import { PurchaseRoomAdMessageComposer, RoomAdErrorEvent, RoomAdPurchaseInfoEvent } from '@octane/renderer';
import { selectOption } from '../../../../../test-utils/selectOption';
import { CatalogLayoutRoomAdsView } from './CatalogLayoutRoomAdsView';

const page = { pageId: 12, offers: [{ offerId: 34, priceInCredits: 5 }], localization: { getText: () => '', getImage: () => null } } as unknown as ICatalogPage;

describe('room ads page (AIR layout_roomads_xml)', () => {
    afterEach(cleanup);

    beforeEach(() => {
        state.sent.length = 0;
        state.alerts.length = 0;
        state.roomId = -1;
        state.setIsVisible.mockClear();
        state.handlers.clear();
    });

    it('shows the price and buys the ad with the filled-in fields', () => {
        render(<CatalogLayoutRoomAdsView page={page} hideNavigation={() => undefined} />);

        act(() => state.handlers.get(RoomAdPurchaseInfoEvent)?.({ getParser: () => ({ rooms: [{ roomId: 99, roomName: 'My room' }] }) }));

        expect(screen.getByText('5 credits')).toBeInTheDocument();

        const buy = screen.getByRole('button', { name: 'buy' });

        fireEvent.click(buy);
        expect(state.alerts.at(-1)).toBe('Give your event a name of at least 5 characters.');

        fireEvent.change(screen.getByLabelText('roomad.catalog_name'), { target: { value: 'Party' } });
        fireEvent.change(screen.getByLabelText('roomad.catalog_description'), { target: { value: 'Come along' } });
        fireEvent.click(screen.getByRole('button', { name: 'buy' }));

        expect(state.sent.some((composer) => composer instanceof PurchaseRoomAdMessageComposer)).toBe(false);
        expect(confirmedPurchase.props.offer.offerId).toBe(34);

        act(() => confirmedPurchase.props.onSend());

        const purchase = state.sent.find((composer) => composer instanceof PurchaseRoomAdMessageComposer) as PurchaseRoomAdMessageComposer;

        expect(purchase?.getMessageArray()).toEqual([12, 34, 99, 'Party', false, 'Come along', 1]);

        act(() => confirmedPurchase.props.onOutcome('refused'));
        expect(screen.getByLabelText('roomad.catalog_name')).toHaveValue('Party');
        expect(state.setIsVisible).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'buy' }));
        act(() => confirmedPurchase.props.onOutcome('bought'));
        expect(screen.getByLabelText('roomad.catalog_name')).toHaveValue('');
        expect(state.setIsVisible).toHaveBeenCalledWith(false);
    });

    it('starts on the room the player is in and lets the description empty', () => {
        state.roomId = 100;
        render(<CatalogLayoutRoomAdsView page={page} hideNavigation={() => undefined} />);

        act(() =>
            state.handlers.get(RoomAdPurchaseInfoEvent)?.({
                getParser: () => ({
                    rooms: [
                        { roomId: 99, roomName: 'My room' },
                        { roomId: 100, roomName: 'My other room' }
                    ]
                })
            })
        );

        fireEvent.change(screen.getByLabelText('roomad.catalog_name'), { target: { value: 'Party' } });
        fireEvent.click(screen.getByRole('button', { name: 'buy' }));
        act(() => confirmedPurchase.props.onSend());

        const purchase = state.sent.find((composer) => composer instanceof PurchaseRoomAdMessageComposer) as PurchaseRoomAdMessageComposer;

        expect(purchase?.getMessageArray()).toEqual([12, 34, 100, 'Party', false, '', 1]);
    });

    it('says that there is no room to promote', () => {
        render(<CatalogLayoutRoomAdsView page={page} hideNavigation={() => undefined} />);

        act(() => state.handlers.get(RoomAdPurchaseInfoEvent)?.({ getParser: () => ({ rooms: [] }) }));
        fireEvent.change(screen.getByLabelText('roomad.catalog_name'), { target: { value: 'Party' } });
        fireEvent.click(screen.getByRole('button', { name: 'buy' }));

        expect(state.alerts.at(-1)).toBe('You have no rooms without an event.');
    });

    it('says so when the page has no offer, instead of sending a purchase the server ignores', () => {
        render(<CatalogLayoutRoomAdsView page={{ ...page, offers: [] }} hideNavigation={() => undefined} />);

        act(() => state.handlers.get(RoomAdPurchaseInfoEvent)?.({ getParser: () => ({ rooms: [{ roomId: 99, roomName: 'My room' }] }) }));

        fireEvent.change(screen.getByLabelText('roomad.catalog_name'), { target: { value: 'Party' } });
        fireEvent.change(screen.getByLabelText('roomad.catalog_description'), { target: { value: 'Come along' } });
        selectOption(screen.getByRole('combobox', { name: 'roomad.catalog_roomname' }), 'My room');

        const buy = screen.queryByRole('button', { name: 'buy' });

        if (buy && !buy.hasAttribute('disabled') && buy.getAttribute('aria-disabled') !== 'true') fireEvent.click(buy);

        expect(state.sent.some((composer) => composer instanceof PurchaseRoomAdMessageComposer)).toBe(false);
    });

    it('takes 25 and 100 characters and tells the buyer which words were filtered', () => {
        render(<CatalogLayoutRoomAdsView page={page} hideNavigation={() => undefined} />);

        act(() => state.handlers.get(RoomAdPurchaseInfoEvent)?.({ getParser: () => ({ rooms: [{ roomId: 99, roomName: 'My room' }] }) }));

        const filtered = { getParser: () => ({ errorCode: 0, filteredText: 'bobba party' }) };

        act(() => state.handlers.get(RoomAdErrorEvent)?.(filtered));
        expect(state.alerts).toHaveLength(0);

        expect(screen.getByLabelText('roomad.catalog_name')).toHaveAttribute('maxlength', '25');
        expect(screen.getByLabelText('roomad.catalog_description')).toHaveAttribute('maxlength', '100');
        fireEvent.change(screen.getByLabelText('roomad.catalog_name'), { target: { value: 'bad party' } });
        fireEvent.click(screen.getByRole('button', { name: 'buy' }));
        act(() => state.handlers.get(RoomAdErrorEvent)?.(filtered));

        expect(state.alerts.at(-1)).toContain('"bobba party"');
    });
});
