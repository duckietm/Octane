import {
    RoomDataParser,
    RoomSessionEvent,
    RoomSettingsDataEvent,
    RoomSettingsSavedEvent,
    RoomSettingsSaveErrorEvent,
    SaveRoomSettingsComposer
} from '@octane/renderer';
import { type FC, useRef, useState } from 'react';
import {
    CreateLinkEvent,
    type IRoomData,
    LocalizeText,
    type RoomSettingsSaveErrorResult,
    resolveRoomSettingsSaveError,
    SendMessageComposer
} from '../../../../api';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardTabsItemView, OctaneCardTabsView, OctaneCardView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useMessageEvent, useOctaneEvent } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldRoomSettingsView, type RoomSettingsSaveState } from './HandheldRoomSettingsView';
import { NavigatorRoomSettingsAccessTabView } from './NavigatorRoomSettingsAccessTabView';
import { NavigatorRoomSettingsBasicTabView } from './NavigatorRoomSettingsBasicTabView';
import { NavigatorRoomSettingsModTabView } from './NavigatorRoomSettingsModTabView';
import { NavigatorRoomSettingsRightsTabView } from './NavigatorRoomSettingsRightsTabView';
import { NavigatorRoomSettingsVipChatTabView } from './NavigatorRoomSettingsVipChatTabView';

const TABS: string[] = [
    'navigator.roomsettings.tab.1',
    'navigator.roomsettings.tab.2',
    'navigator.roomsettings.tab.3',
    'navigator.roomsettings.tab.4',
    'navigator.roomsettings.tab.5'
];

export const NavigatorRoomSettingsView: FC = () => {
    const [roomData, setRoomData] = useState<IRoomData>(null);
    const latestRoomData = useRef<IRoomData>(null);
    latestRoomData.current = roomData;
    const [currentTab, setCurrentTab] = useState(TABS[0]);
    const [fieldErrors, setFieldErrors] = useState<RoomSettingsSaveErrorResult['errors']>({});
    // AIR's _savedFlatId: a save error is shown only for a save this window sent.
    const pendingSaveRoomId = useRef(0);
    // Phone only: where the last change stands, shown in the sheet's strip.
    const [saveState, setSaveState] = useState<RoomSettingsSaveState>('idle');
    const isHandheld = useIsHandheld();

    useMessageEvent<RoomSettingsSaveErrorEvent>(RoomSettingsSaveErrorEvent, (event) => {
        const parser = event.getParser();

        if (!parser || !roomData || parser.roomId !== roomData.roomId || pendingSaveRoomId.current < 1) return;

        pendingSaveRoomId.current = 0;

        const result = resolveRoomSettingsSaveError(parser.code, parser.message, roomData.tags ?? []);

        setCurrentTab(TABS[result.tab - 1] ?? TABS[0]);
        setFieldErrors(result.errors);
        setSaveState('error');
    });

    useMessageEvent<RoomSettingsSavedEvent>(RoomSettingsSavedEvent, (event) => {
        const parser = event.getParser();

        if (!parser || !roomData || parser.roomId !== roomData.roomId) return;

        setSaveState((prev) => (prev === 'saving' ? 'saved' : prev));
    });

    useMessageEvent<RoomSettingsDataEvent>(RoomSettingsDataEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        const data = parser.data;

        setRoomData({
            roomId: data.roomId,
            roomName: data.name,
            roomDescription: data.description,
            categoryId: data.categoryId,
            userCount: data.maximumVisitorsLimit,
            tags: data.tags,
            tradeState: data.tradeMode,
            allowWalkthrough: data.allowWalkThrough,
            allowUnderpass: data.allowUnderpass,
            muteAllPets: data.muteAllPets,
            leaveOnDoorTileEnabled: data.leaveOnDoorTileEnabled,
            idleSleepEnabled: data.idleSleepEnabled,
            idleSleepTimeoutSeconds: data.idleSleepTimeoutSeconds,
            idleAutokickEnabled: data.idleAutokickEnabled,
            idleAutokickTimeoutSeconds: data.idleAutokickTimeoutSeconds,
            lockState: data.doorMode,
            password: null,
            allowPets: data.allowPets,
            allowPetsEat: data.allowFoodConsume,
            hideWalls: data.hideWalls,
            wallThickness: data.wallThickness,
            floorThickness: data.floorThickness,
            chatSettings: {
                mode: data.chatSettings.mode,
                weight: data.chatSettings.weight,
                speed: data.chatSettings.speed,
                distance: data.chatSettings.distance,
                protection: data.chatSettings.protection
            },
            moderationSettings: {
                allowMute: data.roomModerationSettings.allowMute,
                allowKick: data.roomModerationSettings.allowKick,
                allowBan: data.roomModerationSettings.allowBan
            },
            hiddenByBc: data.hiddenByBc,
            groupId: data.groupId,
            hasPassword: data.hasPassword
        });

        setFieldErrors({});
        setSaveState('idle');
        pendingSaveRoomId.current = 0;
        // The bans list is asked for by the Mod tab when it opens (the only view that listens for it): asked for here
        // too, every settings load sent a request whose answer nobody read.
    });

    const onClose = () => {
        setRoomData(null);
        setCurrentTab(TABS[0]);
        setFieldErrors({});
        setSaveState('idle');
        pendingSaveRoomId.current = 0;
    };

    /** The window of a room goes away with it: the settings of another room (opened from the navigator) stay. */
    useOctaneEvent<RoomSessionEvent>(RoomSessionEvent.ENDED, (event) => {
        if (latestRoomData.current && event.session?.roomId === latestRoomData.current.roomId) onClose();
    });

    const handleChange = (field: string, value: string | number | boolean | string[]) => {
        // AIR clears every field error before it sends a save.
        setFieldErrors({});
        if (roomData) pendingSaveRoomId.current = roomData.roomId;

        // The new settings are worked out here and sent once: an updater may run twice (StrictMode) or later.
        const prevValue = latestRoomData.current;
        if (!prevValue) return;

        // The nested settings are copied too: writing into them changed the previous state, so a VIP chat tab keyed
        // on chatSettings never saw the change and a refused save had nothing to go back to.
        const newValue = {
            ...prevValue,
            chatSettings: { ...prevValue.chatSettings },
            moderationSettings: { ...prevValue.moderationSettings }
        };

        switch (field) {
            case 'name':
                newValue.roomName = String(value);
                break;
            case 'description':
                newValue.roomDescription = String(value);
                break;
            case 'category':
                newValue.categoryId = Number(value);
                break;
            case 'max_visitors':
                newValue.userCount = Number(value);
                break;
            case 'trade_state':
                newValue.tradeState = Number(value);
                break;
            case 'tags':
                newValue.tags = value as Array<string>;
                break;
            case 'allow_walkthrough':
                newValue.allowWalkthrough = Boolean(value);
                break;
            case 'allow_underpass':
                newValue.allowUnderpass = Boolean(value);
                break;
            case 'mute_all_pets':
                newValue.muteAllPets = Boolean(value);
                break;
            case 'leave_on_door_tile_enabled':
                newValue.leaveOnDoorTileEnabled = Boolean(value);
                break;
            case 'idle_sleep_enabled':
                newValue.idleSleepEnabled = Boolean(value);
                break;
            case 'idle_sleep_timeout_seconds':
                newValue.idleSleepTimeoutSeconds = Number(value);
                break;
            case 'idle_autokick_enabled':
                newValue.idleAutokickEnabled = Boolean(value);
                break;
            case 'idle_autokick_timeout_seconds':
                newValue.idleAutokickTimeoutSeconds = Number(value);
                break;
            case 'allow_pets':
                newValue.allowPets = Boolean(value);
                break;
            case 'allow_pets_eat':
                newValue.allowPetsEat = Boolean(value);
                break;
            case 'hide_walls':
                newValue.hideWalls = Boolean(value);
                break;
            case 'wall_thickness':
                newValue.wallThickness = Number(value);
                break;
            case 'floor_thickness':
                newValue.floorThickness = Number(value);
                break;
            case 'lock_state':
                newValue.lockState = Number(value);
                break;
            case 'password':
                newValue.lockState = RoomDataParser.PASSWORD_STATE;
                newValue.password = String(value);
                newValue.hasPassword = true;
                break;
            case 'moderation_mute':
                newValue.moderationSettings.allowMute = Number(value);
                break;
            case 'moderation_kick':
                newValue.moderationSettings.allowKick = Number(value);
                break;
            case 'moderation_ban':
                newValue.moderationSettings.allowBan = Number(value);
                break;
            case 'bubble_mode':
                newValue.chatSettings.mode = Number(value);
                break;
            case 'chat_weight':
                newValue.chatSettings.weight = Number(value);
                break;
            case 'bubble_speed':
                newValue.chatSettings.speed = Number(value);
                break;
            case 'flood_protection':
                newValue.chatSettings.protection = Number(value);
                break;
            case 'chat_distance':
                newValue.chatSettings.distance = Number(value);
                break;
        }

        latestRoomData.current = newValue;
        setRoomData(newValue);
        setSaveState('saving');

        SendMessageComposer(
            new SaveRoomSettingsComposer(
                newValue.roomId,
                newValue.roomName,
                newValue.roomDescription,
                newValue.lockState,
                newValue.password,
                Math.max(1, Math.min(200, Number(newValue.userCount) || 1)),
                newValue.categoryId,
                newValue.tags.length,
                newValue.tags,
                newValue.tradeState,
                newValue.allowPets,
                newValue.allowPetsEat,
                newValue.allowWalkthrough,
                newValue.hideWalls,
                newValue.wallThickness,
                newValue.floorThickness,
                newValue.moderationSettings.allowMute,
                newValue.moderationSettings.allowKick,
                newValue.moderationSettings.allowBan,
                newValue.chatSettings.mode,
                newValue.chatSettings.weight,
                newValue.chatSettings.speed,
                Math.max(1, Math.min(99, Number(newValue.chatSettings.distance) || 1)),
                newValue.chatSettings.protection,
                newValue.allowUnderpass,
                newValue.muteAllPets,
                newValue.leaveOnDoorTileEnabled,
                newValue.idleSleepEnabled,
                newValue.idleSleepEnabled ? Math.max(30, Math.min(3600, Number(newValue.idleSleepTimeoutSeconds) || 30)) : 0,
                newValue.idleAutokickEnabled,
                newValue.idleAutokickEnabled
                    ? Math.max(
                          newValue.idleSleepEnabled ? (Number(newValue.idleSleepTimeoutSeconds) || 30) + 30 : 60,
                          Math.min(36000, Number(newValue.idleAutokickTimeoutSeconds) || 60)
                      )
                    : 0
            )
        );
    };

    if (!roomData) return null;

    const tabContent = (
        <>
            {currentTab === TABS[0] && (
                <NavigatorRoomSettingsBasicTabView errors={fieldErrors} handleChange={handleChange} roomData={roomData} onClose={onClose} />
            )}
            {currentTab === TABS[1] && <NavigatorRoomSettingsAccessTabView errors={fieldErrors} handleChange={handleChange} roomData={roomData} />}
            {currentTab === TABS[2] && <NavigatorRoomSettingsRightsTabView handleChange={handleChange} roomData={roomData} />}
            {currentTab === TABS[3] && <NavigatorRoomSettingsVipChatTabView errors={fieldErrors} handleChange={handleChange} roomData={roomData} />}
            {currentTab === TABS[4] && <NavigatorRoomSettingsModTabView handleChange={handleChange} roomData={roomData} />}
        </>
    );

    if (isHandheld) {
        return (
            <HandheldRoomSettingsView
                activeTab={currentTab}
                roomName={roomData.roomName}
                saveState={currentTab === TABS[2] ? null : saveState}
                tabs={TABS}
                onClose={onClose}
                onHelp={currentTab === TABS[3] ? () => CreateLinkEvent('habbopages/chat/options') : undefined}
                onTab={setCurrentTab}
            >
                {tabContent}
            </HandheldRoomSettingsView>
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldSheet
                className="octane-room-settings min-w-0 w-[min(341px,calc(100vw-16px))] h-[min(520px,calc(100vh-16px))] max-w-[calc(100vw-16px)]"
                isResizable={false}
                uniqueKey="octane-room-settings"
            >
                <OctaneCardHeaderView
                    headerText={LocalizeText('navigator.roomsettings')}
                    isInfoToHabboPages={currentTab === TABS[3]}
                    onClickInfoHabboPages={() => {
                        if (currentTab === TABS[3]) CreateLinkEvent('habbopages/chat/options');
                    }}
                    onCloseClick={onClose}
                />
                <OctaneCardTabsView>
                    {TABS.map((tab) => {
                        return (
                            <OctaneCardTabsItemView key={tab} isActive={currentTab === tab} onClick={() => setCurrentTab(tab)}>
                                {LocalizeText(tab)}
                            </OctaneCardTabsItemView>
                        );
                    })}
                </OctaneCardTabsView>
                <OctaneCardContentView overflow="auto">{tabContent}</OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
