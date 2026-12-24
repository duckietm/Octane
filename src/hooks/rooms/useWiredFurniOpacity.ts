import {
    GetRoomEngine,
    OctaneEventType,
    RoomEngineObjectEvent,
    RoomEntryInfoMessageEvent,
    RoomObjectCategory,
    type SocketReauthenticatedEvent,
    WiredFeatureCapabilitiesComposer,
    WiredFurniOpacityEvent
} from '@octane/renderer';
import { useEffect, useRef } from 'react';
import { SendMessageComposer } from '../../api';
import { useMessageEvent, useOctaneEvent } from '../events';
import { WiredFurniOpacityController } from './WiredFurniOpacityController';

const WIRED_FEATURE_PROTOCOL_VERSION = 1;
const WIRED_FEATURE_OPACITY = 1;
const WIRED_FEATURE_MOVE_STYLE = 2;
const WIRED_FEATURE_TRAJECTORY = 4;

const announceCapabilities = () =>
    SendMessageComposer(
        new WiredFeatureCapabilitiesComposer(WIRED_FEATURE_PROTOCOL_VERSION, WIRED_FEATURE_OPACITY | WIRED_FEATURE_MOVE_STYLE | WIRED_FEATURE_TRAJECTORY)
    );

/**
 * Applies the furni opacity wired sets, and tells the server which wired features this client draws. The server keeps
 * that per connection, so it is said on every room entry, also of the same room, and after a reconnect that kept the
 * room open (no entry follows then).
 */
export const useWiredFurniOpacity = (roomId: number): void => {
    const controllerRef = useRef<WiredFurniOpacityController>(null);

    if (!controllerRef.current) {
        controllerRef.current = new WiredFurniOpacityController(
            {
                getObject: (activeRoomId, itemId, category) => GetRoomEngine().getRoomObject(activeRoomId, itemId, category)
            },
            {
                now: () => performance.now(),
                request: (callback) => requestAnimationFrame(callback),
                cancel: (handle) => cancelAnimationFrame(handle)
            }
        );
    }

    useMessageEvent<WiredFurniOpacityEvent>(WiredFurniOpacityEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        controllerRef.current.apply(parser.roomId, parser.updates);
    });

    useOctaneEvent<RoomEngineObjectEvent>([RoomEngineObjectEvent.ADDED, RoomEngineObjectEvent.REMOVED], (event) => {
        if (event.category !== RoomObjectCategory.FLOOR && event.category !== RoomObjectCategory.WALL) return;

        if (event.type === RoomEngineObjectEvent.ADDED) {
            controllerRef.current.objectAdded(event.roomId, event.objectId, event.category);
        } else {
            controllerRef.current.objectRemoved(event.roomId, event.objectId, event.category);
        }
    });

    useMessageEvent<RoomEntryInfoMessageEvent>(RoomEntryInfoMessageEvent, () => announceCapabilities());

    useOctaneEvent<SocketReauthenticatedEvent>(OctaneEventType.SOCKET_REAUTHENTICATED, (event) => {
        if (!event.sessionResumed || roomId <= 0) return;

        controllerRef.current.expectSnapshot();
        announceCapabilities();
    });

    useEffect(() => {
        controllerRef.current.setRoom(roomId);
    }, [roomId]);

    useEffect(() => () => controllerRef.current.dispose(), []);
};
