import { GetSessionDataManager, RoomDataParser } from '@octane/renderer';
import type { FC, KeyboardEvent, MouseEvent } from 'react';
import { CreateRoomSession, DoorStateType, TryVisitRoom } from '../../../../api';
import { LayoutBadgeImageView, LayoutRoomThumbnailView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useDoorState, useNavigatorRoomInfoPopupStore } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldNavigatorRoomRowView } from './HandheldNavigatorRoomRowView';
import { NavigatorSearchResultItemInfoView } from './NavigatorSearchResultItemInfoView';
import { NavigatorUserCountView } from './NavigatorUserCountView';

export interface NavigatorSearchResultItemViewProps {
    roomData: RoomDataParser;
    thumbnail?: boolean;
    eventTitle?: boolean;
    stripe?: boolean;
}

export const NavigatorSearchResultItemView: FC<NavigatorSearchResultItemViewProps> = (props) => {
    const { roomData = null, thumbnail = false, eventTitle = false, stripe = false } = props;
    const { setSnapshot: setDoorData } = useDoorState();
    const isHandheld = useIsHandheld();
    const title = eventTitle && roomData.roomAdName ? roomData.roomAdName : roomData.roomName;

    const doorClass = () => {
        if (roomData.doorMode === RoomDataParser.DOORBELL_STATE) return 'octane-navigator-air__door octane-navigator-air__door--doorbell';
        if (roomData.doorMode === RoomDataParser.PASSWORD_STATE) return 'octane-navigator-air__door octane-navigator-air__door--password';
        if (roomData.doorMode === RoomDataParser.INVISIBLE_STATE) return 'octane-navigator-air__door octane-navigator-air__door--invisible';

        return '';
    };

    const visitRoom = (event: MouseEvent) => {
        event.stopPropagation();
        if (roomData.ownerId !== GetSessionDataManager().userId) {
            if (roomData.habboGroupId !== 0) {
                TryVisitRoom(roomData.roomId);
                return;
            }

            switch (roomData.doorMode) {
                case RoomDataParser.DOORBELL_STATE:
                    setDoorData((prevValue) => {
                        const newValue = { ...prevValue };
                        newValue.roomInfo = roomData;
                        newValue.state = DoorStateType.START_DOORBELL;
                        return newValue;
                    });
                    return;
                case RoomDataParser.PASSWORD_STATE:
                    setDoorData((prevValue) => {
                        const newValue = { ...prevValue };
                        newValue.roomInfo = roomData;
                        newValue.state = DoorStateType.START_PASSWORD;
                        return newValue;
                    });
                    return;
            }
        }

        CreateRoomSession(roomData.roomId);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
        // The info button inside the row has its own keys; only the row itself visits the room.
        if (event.target !== event.currentTarget) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;

        event.preventDefault();
        visitRoom(event as unknown as MouseEvent);
    };

    const retargetPopup = (event: MouseEvent<HTMLElement>) => {
        useNavigatorRoomInfoPopupStore.getState().retargetIfVisible(roomData, thumbnail ? 'tile' : 'row', event.currentTarget.getBoundingClientRect());
    };

    // Phone layout: a room is a card (with its picture, or compact without) that enters on a tap; the "i" opens its info.
    if (isHandheld)
        return <HandheldNavigatorRoomRowView compact={!thumbnail} doorClassName={doorClass()} roomData={roomData} title={title} onVisit={visitRoom} />;

    if (thumbnail)
        return (
            <NativeTextTree>
                {/* biome-ignore lint/a11y/useSemanticElements: the tile holds the info button, and a button cannot contain a button */}
                <div
                    role="button"
                    tabIndex={0}
                    aria-label={title}
                    className={`octane-navigator-air__tile${stripe ? ' is-stripe' : ''}`}
                    onClick={visitRoom}
                    onKeyDown={handleKeyDown}
                    onMouseEnter={retargetPopup}
                >
                    <LayoutRoomThumbnailView className="octane-navigator-air__tile-thumb" customUrl={roomData.officialRoomPicRef} roomId={roomData.roomId}>
                        {roomData.habboGroupId > 0 && (
                            <LayoutBadgeImageView badgeCode={roomData.groupBadgeCode} className="octane-navigator-air__tile-badge" isGroup={true} />
                        )}
                        <NavigatorUserCountView userCount={roomData.userCount} maxUserCount={roomData.maxUserCount} />
                        {doorClass() && <i className={`octane-navigator-air__tile-door ${doorClass()}`} />}
                    </LayoutRoomThumbnailView>
                    <div className="octane-navigator-air__tile-name">
                        <span>{title}</span>
                        <NavigatorSearchResultItemInfoView roomData={roomData} thumbnail={true} />
                    </div>
                </div>
            </NativeTextTree>
        );

    return (
        <NativeTextTree>
            {/* biome-ignore lint/a11y/useSemanticElements: the row holds the info button, and a button cannot contain a button */}
            <div
                role="button"
                tabIndex={0}
                aria-label={title}
                className={`octane-navigator-air__row${stripe ? ' is-stripe' : ''}`}
                onClick={visitRoom}
                onKeyDown={handleKeyDown}
                onMouseEnter={retargetPopup}
            >
                <NavigatorUserCountView userCount={roomData.userCount} maxUserCount={roomData.maxUserCount} />
                <span className="octane-navigator-air__row-name">{title}</span>
                {doorClass() && <i className={`octane-navigator-air__row-door ${doorClass()}`} />}
                {roomData.habboGroupId > 0 && <i className="octane-navigator-air__row-group octane-navigator-air__group" />}
                <NavigatorSearchResultItemInfoView roomData={roomData} />
            </div>
        </NativeTextTree>
    );
};
