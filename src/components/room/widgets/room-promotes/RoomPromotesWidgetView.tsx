import { CreateLinkEvent, DesktopViewEvent } from '@octane/renderer';
import { type FC, useState } from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { CanManageRoomEvent, GetConfigurationValue, localizeWithFallback } from '../../../../api';
import { Button, Flex, Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useActiveRoomSessionSnapshot, useMessageEvent, useRoomPromote, useUserDataSnapshot } from '../../../../hooks';
import { RoomPromoteEditWidgetView, RoomPromoteMyOwnEventWidgetView, RoomPromoteOtherEventWidgetView } from './views';

export const RoomPromotesWidgetView: FC = () => {
    // The event being edited. The widget never unmounts, so a plain flag stayed on for the next room's event (or
    // another player's), and the editor kept the old event's texts: only the event it was opened for is edited.
    const [editingAdId, setEditingAdId] = useState<number | null>(null);
    const [isOpen, setIsOpen] = useState<boolean>(true);
    const { promoteInformation, setPromoteInformation, setIsExtended } = useRoomPromote('promoteInformation', 'setPromoteInformation', 'setIsExtended');
    const { userId } = useUserDataSnapshot();
    const roomSession = useActiveRoomSessionSnapshot();
    const mayManage = !!roomSession && CanManageRoomEvent(roomSession.controllerLevel);

    useMessageEvent<DesktopViewEvent>(DesktopViewEvent, () => {
        setPromoteInformation(null);
    });

    if (!promoteInformation || promoteInformation.data.adId === -1) {
        if (!mayManage || !GetConfigurationValue<boolean>('eventinfo.enabled', true)) return null;

        const getEvent = () => {
            setIsExtended(false);
            CreateLinkEvent('catalog/open/room_event');
        };

        return (
            <NativeTextTree>
                <div className="px-1.25 py-1.5 [box-shadow:inset_0_5px_#22222799,inset_0_-4px_#12121599] text-sm bg-[#1c1c20f2] rounded">
                    <Button fullWidth variant="success" onClick={getEvent}>
                        {localizeWithFallback('roomad.get.event', 'Advertise room')}
                    </Button>
                </div>
            </NativeTextTree>
        );
    }

    const isOwnEvent = mayManage || userId === promoteInformation.data.ownerAvatarId;
    const isEditingPromote = isOwnEvent && editingAdId !== null && editingAdId === promoteInformation.data.adId;

    return (
        <NativeTextTree>
            {promoteInformation.data.adId !== -1 && (
                <div className="px-1.25 py-1.5 [box-shadow:inset_0_5px_#22222799,inset_0_-4px_#12121599] text-sm  bg-[#1c1c20f2] rounded">
                    <div className="flex flex-col">
                        <Flex
                            component={BaseButton}
                            type="button"
                            pointer
                            alignItems="center"
                            justifyContent="between"
                            onClick={() => setIsOpen((value) => !value)}
                        >
                            <Text overflow="hidden" variant="white">
                                {promoteInformation.data.eventName}
                            </Text>
                            {isOpen && <FaChevronUp className="fa-icon" />}
                            {!isOpen && <FaChevronDown className="fa-icon" />}
                        </Flex>
                        {isOpen && !isOwnEvent && <RoomPromoteOtherEventWidgetView eventDescription={promoteInformation.data.eventDescription} />}
                        {isOpen && isOwnEvent && (
                            <RoomPromoteMyOwnEventWidgetView
                                eventDescription={promoteInformation.data.eventDescription}
                                setIsEditingPromote={() => setEditingAdId(promoteInformation.data.adId)}
                            />
                        )}
                        {isEditingPromote && (
                            <RoomPromoteEditWidgetView
                                key={promoteInformation.data.adId}
                                eventDescription={promoteInformation.data.eventDescription}
                                eventId={promoteInformation.data.adId}
                                eventName={promoteInformation.data.eventName}
                                setIsEditingPromote={() => setEditingAdId(null)}
                            />
                        )}
                    </div>
                </div>
            )}
        </NativeTextTree>
    );
};
