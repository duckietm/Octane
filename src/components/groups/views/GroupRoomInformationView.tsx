import {
    DesktopViewEvent,
    GetGuestRoomResultEvent,
    GroupDetailsChangedMessageEvent,
    GroupInformationComposer,
    GroupInformationEvent,
    type GroupInformationParser,
    HabboGroupDeactivatedMessageEvent,
    RoomEntryInfoMessageEvent
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useRef, useState } from 'react';
import {
    GetGroupInformation,
    GetGroupManager,
    GetRoomSession,
    GroupMembershipType,
    GroupType,
    LocalizeText,
    SendMessageComposer,
    TryJoinGroup
} from '../../../api';
import groupBaseIcon from '../../../assets/images/groups/swf/group_base_icon.png';
import { Button, Flex, LayoutBadgeImageView, Text } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useGroupLeave, useMessageEvent, useRoomEnterOnce, useUserDataSnapshot } from '../../../hooks';

export const GroupRoomInformationView: FC = () => {
    const expectedGroupIdRef = useRef<number>(0);
    const requestRetryCountRef = useRef<number>(0);
    const requestRetryTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);
    const [groupInformation, setGroupInformation] = useState<GroupInformationParser>(null);
    const [isOpen, setIsOpen] = useState<boolean>(true);

    const clearRequestRetryTimeout = useCallback(() => {
        if (!requestRetryTimeoutRef.current) return;

        clearTimeout(requestRetryTimeoutRef.current);
        requestRetryTimeoutRef.current = null;
    }, []);

    const scheduleGroupInfoRetry = (groupId: number) => {
        if (requestRetryCountRef.current >= 2) return;

        clearRequestRetryTimeout();

        requestRetryTimeoutRef.current = setTimeout(() => {
            requestRetryTimeoutRef.current = null;

            if (expectedGroupIdRef.current !== groupId) return;
            if (groupInformation && groupInformation.id === groupId) return;

            requestRetryCountRef.current++;
            SendMessageComposer(new GroupInformationComposer(groupId, false));
            scheduleGroupInfoRetry(groupId);
        }, 700);
    };

    const requestGroupInformation = (groupId: number) => {
        if (groupId <= 0) return;

        requestRetryCountRef.current = 0;
        clearRequestRetryTimeout();

        SendMessageComposer(new GroupInformationComposer(groupId, false));
        scheduleGroupInfoRetry(groupId);
    };

    const resetGroupState = () => {
        expectedGroupIdRef.current = 0;
        requestRetryCountRef.current = 0;
        clearRequestRetryTimeout();
        setGroupInformation(null);
    };

    const setRequestedGroupId = (groupId: number) => {
        expectedGroupIdRef.current = groupId;
    };

    useMessageEvent<DesktopViewEvent>(DesktopViewEvent, () => {
        resetGroupState();
    });

    useMessageEvent<RoomEntryInfoMessageEvent>(RoomEntryInfoMessageEvent, () => {
        resetGroupState();
    });

    const isFirstRoomEnter = useRoomEnterOnce();

    useMessageEvent<GetGuestRoomResultEvent>(GetGuestRoomResultEvent, (event) => {
        const parser = event.getParser();

        // A room info refresh is not an entry: the group was looked up again at each refresh. Another room's info (a
        // room-link furni, a forward) is answered as an entry too, and showed that room's group here.
        if (!parser.roomEnter || parser.data.roomId !== GetRoomSession()?.roomId || !isFirstRoomEnter(parser.data.roomId)) return;

        if (parser.data.habboGroupId > 0) {
            setRequestedGroupId(parser.data.habboGroupId);
            requestGroupInformation(parser.data.habboGroupId);
        } else {
            resetGroupState();
        }
    });

    useMessageEvent<HabboGroupDeactivatedMessageEvent>(HabboGroupDeactivatedMessageEvent, (event) => {
        const parser = event.getParser();

        if (!groupInformation || (parser.groupId !== groupInformation.id && parser.groupId !== expectedGroupIdRef.current)) return;

        resetGroupState();
    });

    useMessageEvent<GroupInformationEvent>(GroupInformationEvent, (event) => {
        const parser = event.getParser();

        if (parser.id !== expectedGroupIdRef.current) return;

        clearRequestRetryTimeout();
        setGroupInformation(parser);
    });

    useMessageEvent<GroupDetailsChangedMessageEvent>(GroupDetailsChangedMessageEvent, (event) => {
        const { groupId } = event.getParser();

        if (groupId > 0 && groupId === expectedGroupIdRef.current) SendMessageComposer(new GroupInformationComposer(groupId, false));
    });

    useEffect(() => () => clearRequestRetryTimeout(), [clearRequestRetryTimeout]);

    // The official leave: ask the server what leaving costs, then confirm (shared with the group windows).
    const leaveGroup = useGroupLeave(groupInformation?.id ?? 0);
    const { userName } = useUserDataSnapshot();

    // Bail out before the handlers below: the React Compiler caches them on groupInformation's fields and reads
    // those fields where the handlers are created, so a check further down came too late in a room without a group.
    if (!groupInformation) return null;

    const isRealOwner = groupInformation.ownerName === userName;

    const getButtonText = () => {
        if (isRealOwner) return 'group.manage';

        if (groupInformation.type === GroupType.PRIVATE) return '';

        if (groupInformation.membershipType === GroupMembershipType.MEMBER) return 'group.leave';

        if (groupInformation.membershipType === GroupMembershipType.NOT_MEMBER && groupInformation.type === GroupType.REGULAR) return 'group.join';

        if (groupInformation.membershipType === GroupMembershipType.REQUEST_PENDING) return 'group.membershippending';

        if (groupInformation.membershipType === GroupMembershipType.NOT_MEMBER && groupInformation.type === GroupType.EXCLUSIVE)
            return 'group.requestmembership';
    };

    const handleButtonClick = () => {
        if (isRealOwner) return GetGroupManager(groupInformation.id);

        if (groupInformation.type === GroupType.PRIVATE && groupInformation.membershipType === GroupMembershipType.NOT_MEMBER) return;

        if (groupInformation.membershipType === GroupMembershipType.MEMBER) {
            leaveGroup();

            return;
        }

        TryJoinGroup(groupInformation.id);
    };

    return (
        <NativeTextTree>
            <div className={`octane-group-room-info pointer-events-auto ml-auto mt-1.5 overflow-hidden ${isOpen ? 'is-open' : 'is-closed'}`}>
                <BaseButton type="button" className="octane-group-room-info__contracted" onClick={() => setIsOpen((value) => !value)}>
                    <img src={groupBaseIcon} alt="" className="octane-group-room-info__base-icon" draggable={false} />
                    <Text variant="white" className="octane-group-room-info__title">
                        {LocalizeText('group.homeroominfo.title')}
                    </Text>
                    <span className="octane-group-room-info__toggle" />
                </BaseButton>
                <div className="octane-group-room-info__content">
                    <Flex
                        component={BaseButton}
                        type="button"
                        pointer
                        alignItems="center"
                        className="octane-group-room-info__main"
                        onClick={() => GetGroupInformation(groupInformation.id)}
                    >
                        <div className="octane-group-room-info__badge">
                            <LayoutBadgeImageView badgeCode={groupInformation.badge} isGroup={true} />
                        </div>
                        <Text wrap variant="white" className="octane-group-room-info__group-name">
                            {groupInformation.title}
                        </Text>
                    </Flex>
                    {(groupInformation.type !== GroupType.PRIVATE || isRealOwner) && (
                        <div className="octane-group-room-info__button-wrap">
                            <Button
                                fullWidth
                                disabled={groupInformation.membershipType === GroupMembershipType.REQUEST_PENDING}
                                className="octane-groups-button octane-group-room-info__button"
                                onClick={handleButtonClick}
                            >
                                {LocalizeText(getButtonText())}
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </NativeTextTree>
    );
};
