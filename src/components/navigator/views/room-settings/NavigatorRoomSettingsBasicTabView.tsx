import { RoomDeleteComposer, YouTubeRoomSettingsComposer, YouTubeRoomSettingsEvent } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import {
    CreateLinkEvent,
    GetMaxVisitorsList,
    getYoutubeRoomEnabled,
    type IRoomData,
    LocalizeText,
    localizeWithFallback,
    type RoomSettingsSaveErrorResult,
    SendMessageComposer,
    setYoutubeRoomEnabled
} from '../../../../api';
import { Column, Flex, Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useActiveRoomSessionSnapshot, useMessageEvent, useNavigatorData, useNotificationActions, useSoundboard } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldRoomSettingsBasicView, type RoomDeleteConfirm } from './HandheldRoomSettingsTabs';
import { NavigatorRoomSettingsFieldErrorView } from './NavigatorRoomSettingsFieldErrorView';

const ROOM_NAME_MIN_LENGTH = 3;
const ROOM_NAME_MAX_LENGTH = 60;
const DESC_MAX_LENGTH = 255;
const TAGS_MAX_LENGTH = 15;

interface NavigatorRoomSettingsTabViewProps {
    roomData: IRoomData;
    handleChange: (field: string, value: string | number | boolean | string[]) => void;
    onClose: () => void;
    errors?: RoomSettingsSaveErrorResult['errors'];
}

export const NavigatorRoomSettingsBasicTabView: FC<NavigatorRoomSettingsTabViewProps> = (props) => {
    const { roomData = null, handleChange = null, onClose = null, errors = {} } = props;
    const [roomName, setRoomName] = useState<string>('');
    const [roomDescription, setRoomDescription] = useState<string>('');
    const [roomTag1, setRoomTag1] = useState<string>('');
    const [roomTag2, setRoomTag2] = useState<string>('');
    const [youtubeEnabled, setYoutubeEnabled] = useState(getYoutubeRoomEnabled());
    const { showConfirm = null } = useNotificationActions();
    const { categories, navigatorData } = useNavigatorData();
    const {
        roomMode: soundboardRoomMode,
        requestedRoomMode: requestedSoundboardRoomMode,
        setRoomMode: setSoundboardRoomMode
    } = useSoundboard('roomMode', 'requestedRoomMode', 'setRoomMode');
    const isHandheld = useIsHandheld();
    const activeRoom = useActiveRoomSessionSnapshot();
    // The YouTube switch and the soundboard mode name no room: the server applies them to the room the player is in,
    // so they are only shown in the settings of that room (from another room's settings they changed this one).
    const inThisRoom = !!roomData && activeRoom?.roomId === roomData.roomId;

    useMessageEvent<YouTubeRoomSettingsEvent>(YouTubeRoomSettingsEvent, (event) => {
        setYoutubeEnabled(event.getParser().youtubeEnabled);
    });

    const toggleYouTube = (enabled: boolean) => {
        setYoutubeEnabled(enabled);
        setYoutubeRoomEnabled(enabled);
        SendMessageComposer(new YouTubeRoomSettingsComposer(enabled));
    };

    /** The delete question (text, title and what confirming does): the desktop asks it in a confirm window, the phone as a card. */
    const getDeleteConfirm = (): RoomDeleteConfirm => {
        const enteredRoom = navigatorData?.enteredGuestRoom;
        const isGroupBase = !!enteredRoom && enteredRoom.roomId === roomData.roomId && enteredRoom.habboGroupId > 0;
        const confirmMessage = LocalizeText('navigator.roomsettings.deleteroom.confirm.message', ['room_name'], [roomData.roomName]);

        const isHomeRoom = !!navigatorData?.homeRoomId && roomData.roomId === navigatorData.homeRoomId;
        const warnings: string[] = [];

        // Deleting the home room leaves the user without one.
        if (isHomeRoom) {
            warnings.push(
                localizeWithFallback(
                    'navigator.delete.homeroom.body',
                    'Warning: this is your home room. If you delete it you will have no home room until you choose another.'
                )
            );
        }

        // Deleting a group's room deletes the group with it.
        if (isGroupBase) warnings.push(localizeWithFallback('group.deletebase.body', 'This room is the home of a group: the group will be deleted too.'));

        return {
            title: LocalizeText('navigator.roomsettings.deleteroom.confirm.title'),
            message: [confirmMessage, ...warnings].join('\n\n'),
            onConfirm: () => {
                SendMessageComposer(new RoomDeleteComposer(roomData.roomId));

                if (onClose) onClose();

                CreateLinkEvent('navigator/search/myworld_view');
            }
        };
    };

    const deleteRoom = () => {
        const confirm = getDeleteConfirm();

        showConfirm(confirm.message, confirm.onConfirm, null, null, null, confirm.title);
    };

    const saveRoomName = (value = roomName) => {
        if (value === roomData.roomName || value.length < ROOM_NAME_MIN_LENGTH || value.length > ROOM_NAME_MAX_LENGTH) return;

        handleChange('name', value);
    };

    const saveRoomDescription = (value = roomDescription) => {
        if (value === roomData.roomDescription || value.length > DESC_MAX_LENGTH) return;

        handleChange('description', value);
    };

    const saveTags = (index: number) => {
        // A room without tags has no entries at all, so an empty field matches an absent tag.
        if (index === 0 && (roomTag1 === (roomData.tags?.[0] ?? '') || roomTag1.length > TAGS_MAX_LENGTH)) return;

        if (index === 1 && (roomTag2 === (roomData.tags?.[1] ?? '') || roomTag2.length > TAGS_MAX_LENGTH)) return;

        if (roomTag1 === '' && roomTag2 !== '') setRoomTag2('');

        handleChange(
            'tags',
            [roomTag1, roomTag2].filter((tag) => tag !== '')
        );
    };

    useEffect(() => {
        setRoomName(roomData.roomName);
        setRoomDescription(roomData.roomDescription);
        setRoomTag1(roomData.tags.length > 0 && roomData.tags[0] ? roomData.tags[0] : '');
        setRoomTag2(roomData.tags.length > 0 && roomData.tags[1] ? roomData.tags[1] : '');
    }, [roomData]);

    // As AIR: the visible categories that are not automatic, plus the room's own one.
    const selectableCategories = (categories ?? []).filter((category) => (category.visible || category.id === roomData.categoryId) && !category.automatic);

    if (isHandheld) {
        return (
            <HandheldRoomSettingsBasicView
                categories={selectableCategories}
                descriptionMaxLength={DESC_MAX_LENGTH}
                errors={errors}
                getDeleteConfirm={getDeleteConfirm}
                handleChange={handleChange}
                inThisRoom={inThisRoom}
                maxVisitors={GetMaxVisitorsList ?? []}
                nameMaxLength={ROOM_NAME_MAX_LENGTH}
                nameTooShort={roomName.length < ROOM_NAME_MIN_LENGTH}
                roomData={roomData}
                roomDescription={roomDescription}
                roomName={roomName}
                roomTag1={roomTag1}
                roomTag2={roomTag2}
                saveRoomDescription={saveRoomDescription}
                saveRoomName={saveRoomName}
                saveTags={saveTags}
                setSoundboardMode={setSoundboardRoomMode}
                soundboardMode={requestedSoundboardRoomMode ?? soundboardRoomMode}
                tag1TooLong={roomTag1.length > TAGS_MAX_LENGTH}
                tag2TooLong={roomTag2.length > TAGS_MAX_LENGTH}
                toggleYouTube={toggleYouTube}
                youtubeEnabled={youtubeEnabled}
                onRoomDescription={setRoomDescription}
                onRoomName={setRoomName}
                onRoomTag1={setRoomTag1}
                onRoomTag2={setRoomTag2}
            />
        );
    }

    return (
        <NativeTextTree>
            <>
                <Column gap={1}>
                    <Text bold>{LocalizeText('navigator.roomname')}</Text>
                    <input
                        className="form-control form-control-sm"
                        value={roomName}
                        maxLength={ROOM_NAME_MAX_LENGTH}
                        onChange={(event) => setRoomName(event.target.value)}
                        onBlur={(event) => saveRoomName(event.currentTarget.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') saveRoomName(event.currentTarget.value);
                        }}
                    />
                    {errors.name ? (
                        <NavigatorRoomSettingsFieldErrorView error={errors.name} />
                    ) : (
                        roomName.length < ROOM_NAME_MIN_LENGTH && (
                            <Text bold small variant="danger">
                                {LocalizeText('navigator.roomsettings.roomnameismandatory')}
                            </Text>
                        )
                    )}
                </Column>
                <Column gap={1}>
                    <Text bold>{LocalizeText('navigator.roomsettings.desc')}</Text>
                    <textarea
                        className="form-control form-control-sm"
                        value={roomDescription}
                        maxLength={DESC_MAX_LENGTH}
                        onChange={(event) => setRoomDescription(event.target.value)}
                        onBlur={(event) => saveRoomDescription(event.currentTarget.value)}
                    />
                    <NavigatorRoomSettingsFieldErrorView error={errors.description} />
                </Column>
                <Column gap={1}>
                    <Text bold>{LocalizeText('navigator.category')}</Text>
                    <Select
                        className="form-select form-select-sm"
                        value={roomData.categoryId}
                        onChange={(event) => handleChange('category', event.target.value)}
                    >
                        {categories &&
                            // As AIR: the visible categories that are not automatic, plus the room's own one.
                            categories
                                .filter((category) => (category.visible || category.id === roomData.categoryId) && !category.automatic)
                                .map((category) => (
                                    <option key={category.id} value={category.id}>
                                        {LocalizeText(category.name)}
                                    </option>
                                ))}
                    </Select>
                </Column>
                <Column gap={1}>
                    <Text bold>{LocalizeText('navigator.maxvisitors')}</Text>
                    <Select
                        className="form-select form-select-sm"
                        value={roomData.userCount}
                        onChange={(event) => handleChange('max_visitors', event.target.value)}
                    >
                        {GetMaxVisitorsList &&
                            GetMaxVisitorsList.map((value) => (
                                <option key={value} value={value}>
                                    {value}
                                </option>
                            ))}
                    </Select>
                </Column>
                <Column gap={1}>
                    <Text bold>{LocalizeText('navigator.tradesettings')}</Text>
                    <Select
                        className="form-select form-select-sm"
                        value={roomData.tradeState}
                        onChange={(event) => handleChange('trade_state', event.target.value)}
                    >
                        <option value="0">{LocalizeText('navigator.roomsettings.trade_not_allowed')}</option>
                        <option value="1">{LocalizeText('navigator.roomsettings.trade_not_with_Controller')}</option>
                        <option value="2">{LocalizeText('navigator.roomsettings.trade_allowed')}</option>
                    </Select>
                </Column>
                <Column gap={1}>
                    <Text bold>{LocalizeText('navigator.tags')}</Text>
                    <Flex gap={1}>
                        <Column fullWidth gap={0}>
                            <input
                                className="form-control form-control-sm"
                                value={roomTag1}
                                onChange={(event) => setRoomTag1(event.target.value)}
                                onBlur={() => saveTags(0)}
                            />
                            {errors.tag1 ? (
                                <NavigatorRoomSettingsFieldErrorView error={errors.tag1} />
                            ) : (
                                roomTag1.length > TAGS_MAX_LENGTH && (
                                    <Text bold small variant="danger">
                                        {LocalizeText('navigator.roomsettings.toomanycharacters')}
                                    </Text>
                                )
                            )}
                        </Column>
                        <Column fullWidth gap={0}>
                            <input
                                className="form-control form-control-sm"
                                value={roomTag2}
                                onChange={(event) => setRoomTag2(event.target.value)}
                                onBlur={() => saveTags(1)}
                            />
                            {errors.tag2 ? (
                                <NavigatorRoomSettingsFieldErrorView error={errors.tag2} />
                            ) : (
                                roomTag2.length > TAGS_MAX_LENGTH && (
                                    <Text bold small variant="danger">
                                        {LocalizeText('navigator.roomsettings.toomanycharacters')}
                                    </Text>
                                )
                            )}
                        </Column>
                    </Flex>
                </Column>
                <Flex alignItems="center" gap={1}>
                    <Checkbox checked={roomData.allowWalkthrough} onCheckedChange={(nextChecked) => handleChange('allow_walkthrough', nextChecked)} />
                    <Text>{LocalizeText('navigator.roomsettings.allow_walk_through')}</Text>
                </Flex>
                {/* Polaris-only. Keep when matching Habbo AIR chrome. */}
                <Flex alignItems="center" gap={1}>
                    <Checkbox checked={roomData.allowUnderpass} onCheckedChange={(nextChecked) => handleChange('allow_underpass', nextChecked)} />
                    <Text>{LocalizeText('navigator.roomsettings.allow_underpass')}</Text>
                </Flex>
                {inThisRoom && (
                    <Flex alignItems="center" gap={1}>
                        <Checkbox
                            aria-label={LocalizeText('widget.room.youtube.shared')}
                            checked={youtubeEnabled}
                            onCheckedChange={(nextChecked) => toggleYouTube(nextChecked)}
                        />
                        <Text>{LocalizeText('widget.room.youtube.shared')}</Text>
                    </Flex>
                )}
                {inThisRoom && (
                    <Column gap={1}>
                        <Text bold>{LocalizeText('soundboard.room.allow')}</Text>
                        <Select
                            aria-label={LocalizeText('soundboard.room.allow')}
                            className="form-select form-select-sm"
                            value={requestedSoundboardRoomMode ?? soundboardRoomMode}
                            onChange={(event) => setSoundboardRoomMode(Number(event.target.value))}
                        >
                            <option value="0">{LocalizeText('soundboard.room.mode.off')}</option>
                            <option value="1">{LocalizeText('soundboard.room.mode.everyone')}</option>
                            <option value="2">{LocalizeText('soundboard.room.mode.rights')}</option>
                        </Select>
                    </Column>
                )}
                <Flex
                    pointer
                    alignItems="center"
                    className="w-full border-0 bg-transparent p-0"
                    component={BaseButton}
                    justifyContent="center"
                    gap={1}
                    onClick={deleteRoom}
                >
                    <FaTimes className="fa-icon shrink-0 text-[#bb2200]" />
                    <Text variant="danger" underline bold className="octane-room-settings-delete whitespace-nowrap">
                        {LocalizeText('navigator.roomsettings.delete')}
                    </Text>
                </Flex>
            </>
        </NativeTextTree>
    );
};
