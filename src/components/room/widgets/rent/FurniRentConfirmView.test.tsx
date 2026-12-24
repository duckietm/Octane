/* @vitest-environment jsdom */

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    tracker: null as { linkReceived: (url: string) => void } | null,
    send: vi.fn(),
    handlers: new Map<unknown, (event: unknown) => void>()
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    AddLinkEventTracker: (tracker: { linkReceived: (url: string) => void }) => (h.tracker = tracker),
    RemoveLinkEventTracker: () => undefined,
    ExtendRentOrBuyoutFurniMessageComposer: class {},
    ExtendRentOrBuyoutStripItemMessageComposer: class {
        public readonly args: unknown[];

        constructor(...args: unknown[]) {
            this.args = args;
        }
    },
    FurniRentOrBuyoutOfferMessageEvent: class {},
    GetRentOrBuyoutOfferMessageComposer: class {},
    GetRoomEngine: () => ({ getRoomObject: () => ({ type: 'rent_sofa' }) }),
    GetSessionDataManager: () => ({
        getFloorItemData: () => ({ className: 'rent_sofa', name: 'Sofa' }),
        getFloorItemDataByName: () => ({ name: 'Sofa' }),
        getWallItemDataByName: () => null
    })
}));

vi.mock('../../../../common/layout/LayoutCurrencyIcon', () => ({ LayoutCurrencyIcon: () => null }));

vi.mock('../../../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: h.send }));

vi.mock('../../../../hooks', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => h.handlers.set(type, handler),
    useNotificationActions: () => ({ simpleAlert: vi.fn() }),
    usePurse: () => ({ getCurrencyAmount: () => 1000 }),
    useRoom: () => ({ roomSession: { roomId: 1 } })
}));

import { FurniRentOrBuyoutOfferMessageEvent, RoomObjectCategory } from '@octane/renderer';
import { RoomWidgetUpdateRoomObjectEvent, UI_EVENT_DISPATCHER } from '../../../../api';
import { FurniRentConfirmView } from './FurniRentConfirmView';

const removed = (id: number, category: number) =>
    act(() => {
        UI_EVENT_DISPATCHER.dispatchEvent(new RoomWidgetUpdateRoomObjectEvent(RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, id, category, 1));
    });

describe('FurniRentConfirmView', () => {
    afterEach(cleanup);

    it('closes when the rented furni leaves the room', () => {
        render(<FurniRentConfirmView />);
        const shown = () => document.querySelector('.octane-furni-rent-confirm');

        act(() => h.tracker?.linkReceived(`rent-furni/extend/12/${RoomObjectCategory.FLOOR}`));
        act(() =>
            h.handlers.get(FurniRentOrBuyoutOfferMessageEvent)?.({
                getParser: () => ({ furniTypeName: 'rent_sofa', buyout: false, priceInCredits: 5, priceInActivityPoints: 0, activityPointType: 0 })
            })
        );
        expect(shown()).not.toBeNull();

        removed(12, RoomObjectCategory.WALL);
        expect(shown()).not.toBeNull();

        removed(12, RoomObjectCategory.FLOOR);
        expect(shown()).toBeNull();
    });

    it('extends a rented furni of the inventory', () => {
        render(<FurniRentConfirmView />);

        act(() => h.tracker?.linkReceived('rent-furni/extend/44/S/7'));
        act(() =>
            h.handlers.get(FurniRentOrBuyoutOfferMessageEvent)?.({
                getParser: () => ({ furniTypeName: 'rent_sofa', buyout: false, priceInCredits: 5, priceInActivityPoints: 0, activityPointType: 0 })
            })
        );
        act(() => (document.querySelector('.octane-furni-rent-confirm__ok') as HTMLElement).click());

        expect(h.send).toHaveBeenLastCalledWith(expect.objectContaining({ args: [44, false] }));
    });
});
