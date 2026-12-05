import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InventoryFurniByRoomView } from './InventoryFurniByRoomView';

const mocks = vi.hoisted(() => ({
    link: vi.fn(),
    send: vi.fn(),
    confirm: vi.fn(),
    alert: vi.fn(),
    handlers: new Map<unknown, (event: unknown) => void>()
}));

vi.mock('@octane/renderer', () => ({
    CreateLinkEvent: mocks.link,
    FurniRoomsEvent: class FurniRoomsEvent {},
    FurniRoomPickedUpEvent: class FurniRoomPickedUpEvent {},
    GetFurniRoomsComposer: class GetFurniRoomsComposer {},
    PickUpFurniFromRoomComposer: class PickUpFurniFromRoomComposer {
        constructor(public readonly roomId: number) {}
    }
}));

vi.mock('../../../../api', () => ({
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.send
}));

vi.mock('../../../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../../../hooks/inventory/useInventoryFurniByRoom')>(
        '../../../../hooks/inventory/useInventoryFurniByRoom'
    );

    return {
        filterFurniRooms: actual.filterFurniRooms,
        useInventoryFurniByRoom: actual.useInventoryFurniByRoom,
        useNotificationActions: () => ({ showConfirm: mocks.confirm, simpleAlert: mocks.alert })
    };
});

vi.mock('../../../../hooks/events', () => ({
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => {
        mocks.handlers.set((type as { name: string }).name, handler);
    }
}));

vi.mock('../../../../common/scroll-area/ClassicScrollAreaView', () => ({ ClassicScrollAreaView: ({ children }: { children: unknown }) => children }));
vi.mock('../InventoryCategoryLoadingView', () => ({ InventoryCategoryLoadingView: () => <div>loading</div> }));
vi.mock('../InventoryCategoryEmptyView', () => ({ InventoryCategoryEmptyView: ({ title }: { title: string }) => <div>{title}</div> }));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.handlers.clear();
});

const fire = (name: string, parser: unknown) => act(() => mocks.handlers.get(name)?.({ getParser: () => parser }));

describe('InventoryFurniByRoomView', () => {
    it('lists the rooms, filters them and picks up after a confirm', () => {
        render(<InventoryFurniByRoomView />);

        expect(screen.getByText('loading')).toBeTruthy();
        expect(mocks.send).toHaveBeenCalledTimes(1);

        fire('FurniRoomsEvent', {
            rooms: [
                { roomId: 5, roomName: 'Lobby', ownerName: 'Ann', furniCount: 40 },
                { roomId: 9, roomName: 'Cafe', ownerName: '', furniCount: 3 }
            ]
        });

        expect(screen.getByText('Lobby')).toBeTruthy();
        expect(screen.getByText('40 furni, owner Ann')).toBeTruthy();

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'caf' } });
        expect(screen.queryByText('Lobby')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Visit' }));
        expect(mocks.link).toHaveBeenCalledWith('navigator/goto/9');

        fireEvent.click(screen.getByRole('button', { name: 'Pick up' }));
        act(() => mocks.confirm.mock.calls[0][1]());
        expect(mocks.send.mock.calls.at(-1)[0]).toMatchObject({ roomId: 9 });

        fire('FurniRoomPickedUpEvent', { roomId: 9, result: 2, count: 0 });
        expect(mocks.alert).toHaveBeenCalledWith('None of your furni is in that room any more.', null, null, null, 'Furni by room');
    });

    it('says so when no furni stands in a room', () => {
        render(<InventoryFurniByRoomView />);
        fire('FurniRoomsEvent', { rooms: [] });

        expect(screen.getByText('No furni in rooms')).toBeTruthy();
    });
});
