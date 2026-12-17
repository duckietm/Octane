/* @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ handlers: new Map<string, (event: unknown) => void>(), send: vi.fn() }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    GetRoomEngine: () => ({ getRoomObject: () => ({ type: 'gnome_box' }) }),
    OpenPetPackageMessageComposer: class {
        constructor(
            readonly objectId: number,
            readonly name: string
        ) {}
    },
    RoomSessionErrorMessageEvent: {
        RSEME_PETS_FORBIDDEN_IN_FLAT: 'pets-forbidden-flat',
        RSEME_PETS_FORBIDDEN_IN_HOTEL: 'pets-forbidden-hotel',
        RSEME_MAX_PETS: 'max-pets',
        RSEME_MAX_NUMBER_OF_OWN_PETS: 'max-own-pets',
        RSEME_NO_FREE_TILES_FOR_PET: 'no-tiles'
    },
    RoomSessionPetPackageEvent: { RSOPPE_OPEN_PET_PACKAGE_REQUESTED: 'requested', RSOPPE_OPEN_PET_PACKAGE_RESULT: 'result' },
    RoomSessionEvent: { ENDED: 'ended' }
}));

vi.mock('../../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: h.send }));

vi.mock('../../events', () => ({
    useOctaneEvent: (type: string | string[], handler: (event: unknown) => void) => {
        for (const one of Array.isArray(type) ? type : [type]) h.handlers.set(one, handler);
    }
}));

vi.mock('../../notification', () => ({ useNotificationActions: () => ({ simpleAlert: vi.fn() }) }));

import { RoomWidgetUpdateRoomObjectEvent, UI_EVENT_DISPATCHER } from '../../../api';
import { usePetPackageWidget } from './usePetPackageWidget';

const fire = (type: string, event: unknown = {}) => act(() => h.handlers.get(type)?.(event));

describe('usePetPackageWidget', () => {
    beforeEach(() => {
        h.handlers.clear();
        h.send.mockClear();
    });

    it('lets Confirm work again after the room refused the pet', () => {
        const { result } = renderHook(() => usePetPackageWidget());

        fire('requested', { objectId: 3, session: { roomId: 1 }, figureData: null });
        act(() => result.current.onChangePetName('Rex'));
        act(() => result.current.onConfirm());
        expect(h.send).toHaveBeenCalledTimes(1);

        // Waiting for the answer: a second click sends nothing.
        act(() => result.current.onConfirm());
        expect(h.send).toHaveBeenCalledTimes(1);

        fire('max-pets');
        act(() => result.current.onConfirm());
        expect(h.send).toHaveBeenCalledTimes(2);
    });

    it('closes when the box leaves the room', () => {
        const { result } = renderHook(() => usePetPackageWidget());

        fire('requested', { objectId: 3, session: { roomId: 1 }, figureData: null });
        expect(result.current.isVisible).toBe(true);

        act(() => {
            UI_EVENT_DISPATCHER.dispatchEvent(new RoomWidgetUpdateRoomObjectEvent(RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, 3, 30, 1));
        });
        expect(result.current.isVisible).toBe(false);
    });
});
