import { DesktopViewEvent } from '@octane/renderer';
import { FC, useState } from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { Flex, Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useMessageEvent, useRoomPromote, useUserDataSnapshot } from '../../../../hooks';
import { RoomPromoteEditWidgetView, RoomPromoteMyOwnEventWidgetView, RoomPromoteOtherEventWidgetView } from './views';

export const RoomPromotesWidgetView: FC<{}> = (props) => {
    // The event being edited. The widget never unmounts, so a plain flag stayed on for the next room's event (or
    // another player's), and the editor kept the old event's texts: only the event it was opened for is edited.
    const [editingAdId, setEditingAdId] = useState<number | null>(null);
    const [isOpen, setIsOpen] = useState<boolean>(true);
    const { promoteInformation, setPromoteInformation } = useRoomPromote('promoteInformation', 'setPromoteInformation');
    const { userId } = useUserDataSnapshot();

    useMessageEvent<DesktopViewEvent>(DesktopViewEvent, (event) => {
        setPromoteInformation(null);
    });

    if (!promoteInformation) return null;

    const isOwnEvent = userId === promoteInformation.data.ownerAvatarId;
    const isEditingPromote = isOwnEvent && editingAdId !== null && editingAdId === promoteInformation.data.adId;

    return (
        <NativeTextTree>
            <>
                {promoteInformation.data.adId !== -1 && (
                    <div className="px-[5px] py-[6px] [box-shadow:inset_0_5px_#22222799,inset_0_-4px_#12121599] text-sm  bg-[#1c1c20f2] rounded">
                        <div className="flex flex-col">
                            <Flex
                                component={BaseButton}
                                type="button"
                                pointer
                                alignItems="center"
                                justifyContent="between"
                                onClick={(event) => setIsOpen((value) => !value)}
                            >
                                <Text overflow="hidden" variant="white">
                                    {promoteInformation.data.eventName}
                                </Text>
                                {isOpen && <FaChevronUp className="fa-icon" />}
                                {!isOpen && <FaChevronDown className="fa-icon" />}
                            </Flex>
                            {isOpen && userId !== promoteInformation.data.ownerAvatarId && (
                                <RoomPromoteOtherEventWidgetView eventDescription={promoteInformation.data.eventDescription} />
                            )}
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
            </>
        </NativeTextTree>
    );
};
