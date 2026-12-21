import {
    FlatControllerAddedEvent,
    FlatControllerRemovedEvent,
    FlatControllersEvent,
    RemoveAllRightsMessageComposer,
    RoomGiveRightsComposer,
    RoomTakeRightsComposer,
    RoomUsersWithRightsComposer
} from '@octane/renderer';
import { type FC, useEffect, useRef, useState } from 'react';
import { type IRoomData, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../api';
import { BaseButton, Button, Column, Flex, Grid, Text, UserProfileIconView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useActiveRoomSessionSnapshot, useFriends, useMessageEvent } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldRoomSettingsRightsView } from './HandheldRoomSettingsTabs';
import { NavigatorRoomSettingsSectionView } from './NavigatorRoomSettingsSectionView';

interface NavigatorRoomSettingsTabViewProps {
    roomData: IRoomData;
    handleChange: (field: string, value: string | number | boolean) => void;
}

// Polaris Staff Chat is not a real friend; keep it out of the rights picker.
const STAFF_CHAT_ID = -1;
const STAFF_CHAT_NAME = 'Staff Chat';

export const NavigatorRoomSettingsRightsTabView: FC<NavigatorRoomSettingsTabViewProps> = (props) => {
    const { roomData = null } = props;
    const [usersWithRights, setUsersWithRights] = useState<Map<number, string>>(new Map());
    const { onlineFriends = [], offlineFriends = [] } = useFriends('onlineFriends', 'offlineFriends');
    const pendingActionsRef = useRef<Set<string>>(new Set());
    const isHandheld = useIsHandheld();
    const activeRoom = useActiveRoomSessionSnapshot();
    // Giving and taking rights name no room: the server applies them to the room the player is in, so from the settings
    // of another room they would change the wrong one.
    const inThisRoom = !!roomData && activeRoom?.roomId === roomData.roomId;
    const notInRoomNote = inThisRoom ? null : localizeWithFallback('navigator.roomsettings.rights.not_in_room', 'Enter this room to give or take rights.');

    const giveRights = (userId: number) => {
        if (inThisRoom) guardedSend(`give_${userId}`, new RoomGiveRightsComposer(userId));
    };

    const takeRights = (userId: number) => {
        if (inThisRoom) guardedSend(`take_${userId}`, new RoomTakeRightsComposer(userId));
    };

    const guardedSend = (key: string, composer: any) => {
        if (pendingActionsRef.current.has(key)) return;

        pendingActionsRef.current.add(key);
        SendMessageComposer(composer);

        setTimeout(() => pendingActionsRef.current.delete(key), 2000);
    };

    const allFriendsRaw = [...onlineFriends, ...offlineFriends];

    const allFriends = allFriendsRaw.filter((friend) => {
        if (friend.id === STAFF_CHAT_ID) return false;
        if (friend.name === STAFF_CHAT_NAME) return false;
        if (friend.id <= 0) return false;

        return true;
    });

    const filteredUsersWithRights = new Map(
        Array.from(usersWithRights.entries()).filter(([id, name]) => {
            if (id === STAFF_CHAT_ID) return false;
            if (name === STAFF_CHAT_NAME) return false;
            if (id <= 0) return false;

            return true;
        })
    );

    const friendsWithoutRights = allFriends.filter((friend) => !filteredUsersWithRights.has(friend.id));

    useMessageEvent<FlatControllersEvent>(FlatControllersEvent, (event) => {
        const parser = event.getParser();

        if (!roomData || roomData.roomId !== parser.roomId) return;

        setUsersWithRights(parser.users);
    });

    useMessageEvent<FlatControllerAddedEvent>(FlatControllerAddedEvent, (event) => {
        const parser = event.getParser();

        if (!roomData || roomData.roomId !== parser.roomId) return;

        setUsersWithRights((prevValue) => {
            const newValue = new Map(prevValue);

            newValue.set(parser.data.userId, parser.data.userName);

            return newValue;
        });
    });

    useMessageEvent<FlatControllerRemovedEvent>(FlatControllerRemovedEvent, (event) => {
        const parser = event.getParser();

        if (!roomData || roomData.roomId !== parser.roomId) return;

        setUsersWithRights((prevValue) => {
            const newValue = new Map(prevValue);

            newValue.delete(parser.userId);

            return newValue;
        });
    });

    useEffect(() => {
        if (!roomData) return;

        SendMessageComposer(new RoomUsersWithRightsComposer(roomData.roomId));
    }, [roomData]);

    if (isHandheld) {
        return (
            <HandheldRoomSettingsRightsView
                friendsTotal={allFriends.length}
                friendsWithoutRights={friendsWithoutRights}
                usersWithRights={Array.from(filteredUsersWithRights.entries())}
                onClearRights={() => roomData && guardedSend('removeAll', new RemoveAllRightsMessageComposer(roomData.roomId))}
                notInRoomNote={notInRoomNote}
                onGiveRights={giveRights}
                onTakeRights={takeRights}
            />
        );
    }

    return (
        <NativeTextTree>
            <Grid>
                <Column size={6}>
                    <NavigatorRoomSettingsSectionView
                        gap={1}
                        className="h-full"
                        title={LocalizeText(
                            'navigator.flatctrls.userswithrights',
                            ['displayed', 'total'],
                            [filteredUsersWithRights.size.toString(), filteredUsersWithRights.size.toString()]
                        )}
                    >
                        <Flex overflow="hidden" className="octane-card-panel p-2 list-container">
                            <Column fullWidth overflow="auto" gap={1}>
                                {Array.from(filteredUsersWithRights.entries()).map(([id, name], index) => {
                                    return (
                                        <Flex key={`${id}-${index}`} shrink alignItems="center" gap={1} overflow="hidden">
                                            <UserProfileIconView userId={id} />
                                            <Text
                                                pointer
                                                grow
                                                className="border-0 bg-transparent p-0 text-left"
                                                component={BaseButton}
                                                disabled={!inThisRoom}
                                                onClick={() => takeRights(id)}
                                            >
                                                {name}
                                            </Text>
                                        </Flex>
                                    );
                                })}
                            </Column>
                        </Flex>

                        <Button
                            classNames={['octane-room-settings-clear-rights']}
                            variant="secondary"
                            onClick={() => roomData && guardedSend('removeAll', new RemoveAllRightsMessageComposer(roomData.roomId))}
                        >
                            {LocalizeText('navigator.flatctrls.clear')}
                        </Button>
                    </NavigatorRoomSettingsSectionView>
                </Column>

                <Column size={6}>
                    <NavigatorRoomSettingsSectionView
                        gap={1}
                        className="h-full"
                        title={LocalizeText(
                            'navigator.flatctrls.friends',
                            ['displayed', 'total'],
                            [friendsWithoutRights.length.toString(), allFriends.length.toString()]
                        )}
                    >
                        {notInRoomNote && <Text small>{notInRoomNote}</Text>}
                        <Flex overflow="hidden" className="octane-card-panel p-2 list-container">
                            <Column fullWidth overflow="auto" gap={1}>
                                {friendsWithoutRights.map((friend, index) => {
                                    return (
                                        <Flex key={`${friend.id}-${index}`} shrink alignItems="center" gap={1} overflow="hidden">
                                            <UserProfileIconView userId={friend.id} />
                                            <Text
                                                pointer
                                                grow
                                                className="border-0 bg-transparent p-0 text-left"
                                                component={BaseButton}
                                                disabled={!inThisRoom}
                                                onClick={() => giveRights(friend.id)}
                                            >
                                                {friend.name}
                                            </Text>
                                        </Flex>
                                    );
                                })}
                            </Column>
                        </Flex>
                    </NavigatorRoomSettingsSectionView>
                </Column>
            </Grid>
        </NativeTextTree>
    );
};
