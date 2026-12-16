/* @vitest-environment jsdom */

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const bus = vi.hoisted(() => ({ handlers: new Map<string, (event: unknown) => void>() }));
const engine = vi.hoisted(() => ({ listeners: [] as { imageReady: (result: unknown) => void }[] }));

vi.mock('@octane/renderer', async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const roomObject = { model: { getValue: () => null } };

    return {
        ...actual,
        RoomSessionPresentEvent: class {
            static RSPE_PRESENT_OPENED = 'RSPE_PRESENT_OPENED';
        },
        RoomEngineTriggerWidgetEvent: class {
            static REQUEST_PRESENT = 'REQUEST_PRESENT';
        },
        GetRoomEngine: () => ({
            activeRoomId: 1,
            getRoomObject: () => roomObject,
            changeObjectModelData: () => undefined,
            getFurnitureFloorImage: (_classId: number, _direction: unknown, _scale: number, listener: { imageReady: (result: unknown) => void }) => {
                engine.listeners.push(listener);

                // The asset is still downloading: the picture comes later through the listener.
                return null;
            }
        }),
        GetSessionDataManager: () => ({
            getFloorItemData: () => ({ name: 'furni' }),
            getWallItemData: () => null,
            getProductData: () => null
        })
    };
});

vi.mock('../../../events', () => ({
    useOctaneEvent: (type: string, handler: (event: unknown) => void) => bus.handlers.set(type, handler)
}));
vi.mock('../../engine', () => ({ useFurniRemovedEvent: () => undefined }));
vi.mock('../../useRoom', () => ({ useRoom: () => ({ roomSession: { roomId: 1, openGift: () => undefined } }) }));
vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    IsOwnerOfFurniture: () => true,
    LocalizeText: (key: string) => key
}));

const { useFurniturePresentWidget } = await import('./useFurniturePresentWidget');

const emit = (type: string, event: unknown) => act(() => bus.handlers.get(type)?.(event));
const image = (src: string) => ({ getImage: async () => ({ src }) });

describe('present picture', () => {
    afterEach(() => {
        cleanup();
        bus.handlers.clear();
        engine.listeners.length = 0;
    });

    it('drops a late picture of the previous present', async () => {
        const { result } = renderHook(() => useFurniturePresentWidget());

        const open = async (objectId: number) => {
            emit('REQUEST_PRESENT', { roomId: 1, objectId, category: 10 });
            act(() => result.current.openPresent());
            emit('RSPE_PRESENT_OPENED', { itemType: 's', classId: objectId, placedItemId: objectId, placedItemType: 's', placedInRoom: false });
        };

        await open(1);
        await open(2);

        const [first, second] = engine.listeners;

        await act(async () => {
            second.imageReady(image('b.png'));
            await Promise.resolve();
        });
        await act(async () => {
            first.imageReady(image('a.png'));
            await Promise.resolve();
        });

        expect(result.current.imageUrl).toBe('b.png');
    });

    it('drops a picture that arrives after the card was closed', async () => {
        const { result } = renderHook(() => useFurniturePresentWidget());

        emit('REQUEST_PRESENT', { roomId: 1, objectId: 3, category: 10 });
        act(() => result.current.openPresent());
        emit('RSPE_PRESENT_OPENED', { itemType: 's', classId: 3, placedItemId: 3, placedItemType: 's', placedInRoom: false });
        act(() => result.current.onClose());

        await act(async () => {
            engine.listeners[0].imageReady(image('late.png'));
            await Promise.resolve();
        });

        expect(result.current.imageUrl).toBeNull();
    });
});
