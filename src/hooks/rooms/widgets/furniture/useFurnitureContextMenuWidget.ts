import {
    ContextMenuEnum,
    GetRoomEngine,
    GroupFurniContextMenuInfoMessageEvent,
    type GroupFurniContextMenuInfoMessageParser,
    RoomEngineTriggerWidgetEvent,
    RoomObjectCategory,
    RoomObjectVariable
} from '@octane/renderer';
import { useRef, useState } from 'react';
import { CreateLinkEvent, IsOwnerOfFurniture, TryJoinGroup, TryVisitRoom } from '../../../../api';
import { useMessageEvent, useOctaneEvent } from '../../../events';
import { useFurniRemovedEvent, useObjectDeselectedEvent, useObjectSelectedEvent } from '../../engine';
import { useRoom } from '../../useRoom';

export const MONSTERPLANT_SEED_CONFIRMATION: string = 'MONSTERPLANT_SEED_CONFIRMATION';
export const PURCHASABLE_CLOTHING_CONFIRMATION: string = 'PURCHASABLE_CLOTHING_CONFIRMATION';
export const GROUP_FURNITURE: string = 'GROUP_FURNITURE';
export const EFFECTBOX_OPEN: string = 'EFFECTBOX_OPEN';
export const MYSTERYTROPHY_OPEN_DIALOG: string = 'MYSTERYTROPHY_OPEN_DIALOG';

const useFurnitureContextMenuWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [mode, setMode] = useState<string>(null);
    const [confirmMode, setConfirmMode] = useState<string>(null);
    const [confirmingObjectId, setConfirmingObjectId] = useState(-1);
    const [groupData, setGroupData] = useState<GroupFurniContextMenuInfoMessageParser>(null);
    const [isGroupMember, setIsGroupMember] = useState(false);
    const [objectOwnerId, setObjectOwnerId] = useState(-1);
    // The furni selected now. The group menu reply carries no request id, so a late reply for a furni the user has
    // left used to turn the next furni's menu into its group menu, or reopen a menu already closed.
    const selectedFurniIdRef = useRef(-1);
    const selectedFurniCategoryRef = useRef(-1);
    // Floor and wall items count their ids apart: a removed wall item must not close a floor item's menu or confirm.
    const objectCategoryRef = useRef(-1);
    const confirmingCategoryRef = useRef(-1);
    const { roomSession = null } = useRoom('roomSession');

    const onClose = () => {
        setObjectId(-1);
        setGroupData(null);
        setIsGroupMember(false);
        setMode(null);
    };

    const closeConfirm = () => {
        setConfirmMode(null);
        setConfirmingObjectId(-1);
    };

    const processAction = (name: string) => {
        if (name) {
            switch (name) {
                case 'use_friend_furni':
                    // biome-ignore lint/correctness/useHookAtTopLevel: useMultistateItem is a RoomSession method, not a React hook.
                    roomSession.useMultistateItem(objectId);
                    break;
                case 'use_monsterplant_seed':
                    setConfirmMode(MONSTERPLANT_SEED_CONFIRMATION);
                    setConfirmingObjectId(objectId);
                    confirmingCategoryRef.current = objectCategoryRef.current;
                    break;
                case 'use_random_teleport':
                    GetRoomEngine().useRoomObject(objectId, RoomObjectCategory.FLOOR);
                    break;
                case 'use_purchaseable_clothing':
                    setConfirmMode(PURCHASABLE_CLOTHING_CONFIRMATION);
                    setConfirmingObjectId(objectId);
                    confirmingCategoryRef.current = objectCategoryRef.current;
                    break;
                case 'use_mystery_box':
                    // biome-ignore lint/correctness/useHookAtTopLevel: useMultistateItem is a RoomSession method, not a React hook.
                    roomSession.useMultistateItem(objectId);
                    break;
                case 'use_mystery_trophy':
                    setConfirmMode(MYSTERYTROPHY_OPEN_DIALOG);
                    setConfirmingObjectId(objectId);
                    confirmingCategoryRef.current = objectCategoryRef.current;
                    break;
                case 'join_group':
                    TryJoinGroup(groupData.guildId);
                    setIsGroupMember(true);
                    return;
                case 'go_to_group_homeroom':
                    if (groupData) TryVisitRoom(groupData.guildHomeRoomId);
                    break;
                case 'open_forum':
                    // The "Open forum" button on group furni was drawn but did nothing.
                    if (groupData) CreateLinkEvent('groupforum/' + groupData.guildId);
                    break;
            }
        }

        onClose();
    };

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(
        [
            RoomEngineTriggerWidgetEvent.OPEN_FURNI_CONTEXT_MENU,
            RoomEngineTriggerWidgetEvent.CLOSE_FURNI_CONTEXT_MENU,
            RoomEngineTriggerWidgetEvent.REQUEST_MONSTERPLANT_SEED_PLANT_CONFIRMATION_DIALOG,
            RoomEngineTriggerWidgetEvent.REQUEST_PURCHASABLE_CLOTHING_CONFIRMATION_DIALOG,
            RoomEngineTriggerWidgetEvent.REQUEST_EFFECTBOX_OPEN_DIALOG,
            RoomEngineTriggerWidgetEvent.REQUEST_MYSTERYBOX_OPEN_DIALOG,
            RoomEngineTriggerWidgetEvent.REQUEST_MYSTERYTROPHY_OPEN_DIALOG
        ],
        (event) => {
            const object = GetRoomEngine().getRoomObject(roomSession.roomId, event.objectId, event.category);

            if (!object) return;

            setObjectOwnerId(object.model.getValue<number>(RoomObjectVariable.FURNITURE_OWNER_ID));

            switch (event.type) {
                case RoomEngineTriggerWidgetEvent.REQUEST_MONSTERPLANT_SEED_PLANT_CONFIRMATION_DIALOG:
                    if (!IsOwnerOfFurniture(object)) return;

                    setConfirmingObjectId(object.id);
                    confirmingCategoryRef.current = event.category;
                    setConfirmMode(MONSTERPLANT_SEED_CONFIRMATION);

                    onClose();
                    return;
                case RoomEngineTriggerWidgetEvent.REQUEST_EFFECTBOX_OPEN_DIALOG:
                    if (!IsOwnerOfFurniture(object)) return;

                    setConfirmingObjectId(object.id);
                    confirmingCategoryRef.current = event.category;
                    setConfirmMode(EFFECTBOX_OPEN);

                    onClose();
                    return;
                case RoomEngineTriggerWidgetEvent.REQUEST_PURCHASABLE_CLOTHING_CONFIRMATION_DIALOG:
                    if (!IsOwnerOfFurniture(object)) return;

                    setConfirmingObjectId(object.id);
                    confirmingCategoryRef.current = event.category;
                    setConfirmMode(PURCHASABLE_CLOTHING_CONFIRMATION);

                    onClose();
                    return;
                case RoomEngineTriggerWidgetEvent.REQUEST_MYSTERYBOX_OPEN_DIALOG:
                    // biome-ignore lint/correctness/useHookAtTopLevel: useMultistateItem is a RoomSession method, not a React hook.
                    roomSession.useMultistateItem(object.id);

                    onClose();
                    return;
                case RoomEngineTriggerWidgetEvent.REQUEST_MYSTERYTROPHY_OPEN_DIALOG:
                    if (!IsOwnerOfFurniture(object)) return;

                    setConfirmingObjectId(object.id);
                    confirmingCategoryRef.current = event.category;
                    setConfirmMode(MYSTERYTROPHY_OPEN_DIALOG);

                    onClose();
                    return;
                case RoomEngineTriggerWidgetEvent.OPEN_FURNI_CONTEXT_MENU:
                    // A group menu left open must not lend its mode and group to this furni.
                    setGroupData(null);
                    setIsGroupMember(false);
                    setMode(null);
                    setObjectId(object.id);
                    objectCategoryRef.current = event.category;

                    switch (event.contextMenu) {
                        case ContextMenuEnum.FRIEND_FURNITURE:
                            setMode(ContextMenuEnum.FRIEND_FURNITURE);
                            return;
                        case ContextMenuEnum.MONSTERPLANT_SEED:
                            if (IsOwnerOfFurniture(object)) setMode(ContextMenuEnum.MONSTERPLANT_SEED);
                            return;
                        case ContextMenuEnum.MYSTERY_BOX:
                            setMode(ContextMenuEnum.MYSTERY_BOX);
                            return;
                        case ContextMenuEnum.MYSTERY_TROPHY:
                            if (IsOwnerOfFurniture(object)) setMode(ContextMenuEnum.MYSTERY_TROPHY);
                            return;
                        case ContextMenuEnum.RANDOM_TELEPORT:
                            setMode(ContextMenuEnum.RANDOM_TELEPORT);
                            return;
                        case ContextMenuEnum.PURCHASABLE_CLOTHING:
                            if (IsOwnerOfFurniture(object)) setMode(ContextMenuEnum.PURCHASABLE_CLOTHING);
                            return;
                    }

                    return;
                case RoomEngineTriggerWidgetEvent.CLOSE_FURNI_CONTEXT_MENU:
                    if (object.id === objectId) onClose();
                    return;
            }
        }
    );

    useObjectSelectedEvent((event) => {
        selectedFurniIdRef.current = event.category === RoomObjectCategory.FLOOR || event.category === RoomObjectCategory.WALL ? event.id : -1;
        selectedFurniCategoryRef.current = selectedFurniIdRef.current === -1 ? -1 : event.category;
    });

    useObjectDeselectedEvent(() => {
        selectedFurniIdRef.current = -1;
    });

    // A confirm for a furni that is picked up or deleted meanwhile would act on an object that is gone.
    useFurniRemovedEvent(confirmingObjectId !== -1 || objectId !== -1, (event) => {
        if (event.id === confirmingObjectId && event.category === confirmingCategoryRef.current) closeConfirm();
        if (event.id === objectId && event.category === objectCategoryRef.current) onClose();
    });

    useMessageEvent<GroupFurniContextMenuInfoMessageEvent>(GroupFurniContextMenuInfoMessageEvent, (event) => {
        const parser = event.getParser();

        if (parser.objectId !== selectedFurniIdRef.current) return;

        setObjectId(parser.objectId);
        objectCategoryRef.current = selectedFurniCategoryRef.current;
        setGroupData(parser);
        setIsGroupMember(parser.userIsMember);
        setMode(GROUP_FURNITURE);
    });

    return { objectId, mode, confirmMode, confirmingObjectId, groupData, isGroupMember, objectOwnerId, closeConfirm, processAction, onClose };
};

export const useFurnitureContextMenuWidget = useFurnitureContextMenuWidgetState;
