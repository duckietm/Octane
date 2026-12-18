import { RoomEngineEvent, RoomObjectCategory, WiredClickUserResponseEvent, WiredFurniContextMenuEvent, WiredUserSelectedComposer } from '@octane/renderer';
import { RoomWidgetUpdateRoomObjectEvent, SendMessageComposer } from '../../../api';
import { wiredContextMenuFurniId } from '../../../api/wired/WiredContextMenu';
import { useMessageEvent, useOctaneEvent, useUiEvent } from '../../events';
import { useObjectDeselectedEvent, useObjectSelectedEvent } from '../engine';
import { useWiredContextMenuStore } from './wiredContextMenuStore';

/**
 * The packets and selection of the WIRED context menus (AIR HabboUserDefinedRoomEvents.userSelected,
 * AvatarInfoWidget.onUserClickHandledEvent, FurnitureContextMenuWidget's furni menu). Mounted once, with the avatar
 * info widget; the menus themselves read `useWiredContextMenuStore`.
 *
 * A unit selection asks the server for the unit's menu (WiredUserSelected) only while the room says it needs the
 * answer. A furni click already goes out from the room engine on every plain click, and its menu comes back unasked.
 */
export const useWiredContextMenuEvents = () => {
    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.GAME_MODE, () => useWiredContextMenuStore.getState().setGameMode(true));
    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.NORMAL_MODE, () => useWiredContextMenuStore.getState().setGameMode(false));

    useObjectSelectedEvent((event) => {
        const store = useWiredContextMenuStore.getState();

        switch (event.category) {
            case RoomObjectCategory.UNIT:
                store.selectUnit(event.id);

                if (store.requiresUserClickResponse) SendMessageComposer(new WiredUserSelectedComposer(event.id));
                return;
            case RoomObjectCategory.FLOOR:
            case RoomObjectCategory.WALL:
                store.selectFurni(wiredContextMenuFurniId(event.id, event.category === RoomObjectCategory.WALL));
                return;
            default:
                store.clearSelection();
        }
    });

    useObjectDeselectedEvent(() => useWiredContextMenuStore.getState().clearSelection());

    useUiEvent<RoomWidgetUpdateRoomObjectEvent>([RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, RoomWidgetUpdateRoomObjectEvent.USER_REMOVED], (event) => {
        const store = useWiredContextMenuStore.getState();

        if (event.category === RoomObjectCategory.UNIT) {
            if (store.selectedUnit === event.id) store.clearSelection();
            return;
        }

        if (store.selectedFurni === wiredContextMenuFurniId(event.id, event.category === RoomObjectCategory.WALL)) store.clearSelection();
    });

    useMessageEvent<WiredClickUserResponseEvent>(WiredClickUserResponseEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        useWiredContextMenuStore.getState().receiveUnitMenu(parser.index, parser.openMenu, parser.items ?? []);
    });

    useMessageEvent<WiredFurniContextMenuEvent>(WiredFurniContextMenuEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        useWiredContextMenuStore.getState().receiveFurniMenu(parser.id, parser.items ?? []);
    });
};
