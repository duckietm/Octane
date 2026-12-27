import {
    BadgeInfoEvent,
    GetBadgeInfoComposer,
    GetResolutionAchievementsMessageComposer,
    GetRoomEngine,
    GetSessionDataManager,
    RoomEngineTriggerWidgetEvent,
    RoomObjectVariable,
    StringDataType
} from '@octane/renderer';
import { useState } from 'react';
import { LocalizeBadgeDescription, LocalizeBadgeName, LocalizeText, SendMessageComposer } from '../../../../api';
import { useMessageEvent, useOctaneEvent } from '../../../events';
import { useNotificationActions } from '../../../notification';
import { useFurniRemovedEvent } from '../../engine';

const useFurnitureBadgeDisplayWidgetState = () => {
    const [objectId, setObjectId] = useState(-1);
    const [category, setCategory] = useState(-1);
    const [badgeName, setBadgeName] = useState('');
    const [badgeDesc, setBadgeDesc] = useState('');
    const [date, setDate] = useState('');
    const [senderName, setSenderName] = useState('');
    const [badgeCode, setBadgeCode] = useState('');
    /** The statue of a finished New Year resolution, which shows its own sentence and no rarity. */
    const [isResolution, setIsResolution] = useState(false);
    const [rarity, setRarity] = useState<{ tier: number; ownerCount: number } | null>(null);
    const { simpleAlert = null } = useNotificationActions();

    const onClose = () => {
        setObjectId(-1);
        setCategory(-1);
        setBadgeName('');
        setBadgeDesc('');
        setDate('');
        setSenderName('');
        setBadgeCode('');
        setIsResolution(false);
        setRarity(null);
    };

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(
        [RoomEngineTriggerWidgetEvent.REQUEST_BADGE_DISPLAY_ENGRAVING, RoomEngineTriggerWidgetEvent.REQUEST_ACHIEVEMENT_RESOLUTION_ENGRAVING],
        (event) => {
            const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

            if (!roomObject) return;

            const stringStuff = new StringDataType();

            stringStuff.initializeFromRoomObjectModel(roomObject.model);

            const code = stringStuff.getValue(1);
            const resolution = event.type === RoomEngineTriggerWidgetEvent.REQUEST_ACHIEVEMENT_RESOLUTION_ENGRAVING;

            setBadgeCode(code);
            setIsResolution(resolution);
            setRarity(null);
            setObjectId(event.objectId);
            setCategory(event.category);
            setBadgeName(LocalizeBadgeName(code));
            setBadgeDesc(LocalizeBadgeDescription(code));
            setDate(stringStuff.getValue(3));
            setSenderName(stringStuff.getValue(2));

            if (!resolution && code) SendMessageComposer(new GetBadgeInfoComposer(code));
        }
    );

    useMessageEvent<BadgeInfoEvent>(BadgeInfoEvent, (event) => {
        const parser = event.getParser();

        if (objectId === -1 || isResolution || !parser || parser.badgeCode !== badgeCode) return;

        setRarity({ tier: parser.badgeRarityId, ownerCount: parser.ownerCount });
    });

    useOctaneEvent<RoomEngineTriggerWidgetEvent>(RoomEngineTriggerWidgetEvent.REQUEST_ACHIEVEMENT_RESOLUTION_FAILED, (event) => {
        const roomObject = GetRoomEngine().getRoomObject(event.roomId, event.objectId, event.category);

        if (!roomObject) return;

        const ownerId = roomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_OWNER_ID);

        if (ownerId !== GetSessionDataManager().userId) return;

        simpleAlert(
            `${LocalizeText('resolution.failed.subtitle')} ${LocalizeText('resolution.failed.text')}`,
            null,
            null,
            null,
            LocalizeText('resolution.failed.title')
        );

        SendMessageComposer(new GetResolutionAchievementsMessageComposer(event.objectId, 0));
    });

    useFurniRemovedEvent(objectId !== -1 && category !== -1, (event) => {
        if (event.id !== objectId || event.category !== category) return;

        onClose();
    });

    return { objectId, category, badgeName, badgeDesc, date, senderName, isResolution, rarity, onClose };
};

export const useFurnitureBadgeDisplayWidget = useFurnitureBadgeDisplayWidgetState;
