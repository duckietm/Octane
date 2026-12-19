import { RoomEventCancelEvent, RoomEventEvent, type RoomEventMessageParser } from '@octane/renderer';
import { useState } from 'react';
import { createSharedFieldsHook, registerSharedHook } from '@/state/useSharedHook';
import { useMessageEvent } from '../../events';

const useRoomPromoteState = () => {
    const [promoteInformation, setPromoteInformation] = useState<RoomEventMessageParser>(null);
    const [isExtended, setIsExtended] = useState<boolean>(false);

    useMessageEvent<RoomEventEvent>(RoomEventEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        setPromoteInformation(parser);
    });

    // AIR (navigator IncomingMessages, RoomEventCancel 3479) forgets the room event when the owner ends it.
    useMessageEvent<RoomEventCancelEvent>(RoomEventCancelEvent, () => {
        setPromoteInformation(null);
        setIsExtended(false);
    });

    return { promoteInformation, isExtended, setPromoteInformation, setIsExtended };
};

export const useRoomPromote = createSharedFieldsHook(useRoomPromoteState);

registerSharedHook(useRoomPromoteState);
