import {
    AddLinkEventTracker,
    CreateLinkEvent,
    GetSessionDataManager,
    type ILinkEventTracker,
    OctaneSettingsEvent,
    RemoveLinkEventTracker,
    RoomChatSettings,
    SoundboardSaveVolumeComposer,
    UserSettingsCameraFollowComposer,
    UserSettingsChatPreferencesComposer,
    UserSettingsEvent,
    UserSettingsOldChatComposer,
    UserSettingsOnlineIndicatorComposer,
    UserSettingsPrivacyComposer,
    UserSettingsRoomInvitesComposer,
    UserSettingsSoundComposer
} from '@octane/renderer';
import { type FC, type ReactNode, useCallback, useEffect, useId, useState } from 'react';
import { useUserChatPreferencesStore } from '@/state/userChatPreferences';
import {
    CHAT_MODE_OWN_FREE_FLOW,
    CHAT_OWN_NORMAL,
    DispatchMainEvent,
    DispatchUiEvent,
    GetConfigurationValue,
    getAccessToken,
    localizeWithFallback,
    SendMessageComposer
} from '../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { DraggableWindow } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { Checkbox } from '../../common/Checkbox';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Radio } from '../../common/Radio';
import { Select } from '../../common/Select';
import { SoundboardVolumeRequestEvent } from '../../events';
import {
    useAvatarClickThrough,
    useCatalogDisplayPreferences,
    useCatalogPlaceMultipleItems,
    useCatalogSkipPurchaseConfirmation,
    useChatWindow,
    useKeyboardMovement,
    useMessageEvent,
    useRoomWheelZoom,
    useUiEvent,
    useWiredToolsActions
} from '../../hooks';
import { useFriendOnlineNotificationStore } from '../../hooks/friends/friendOnlineNotificationStore';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { useUserDataSnapshot } from '../../hooks/session/useSessionSnapshots';
import { useWiredUIKeyboardLayout } from '../../hooks/wired/useWiredUIKeyboardLayout';
import { useWiredCinematicStore } from '../../hooks/wired/wiredCinematicStore';
import { WIRED_UI_WARNING_IGNORED_FLAG } from '../../hooks/wired/wiredUIStore';
import { WiredUIIgnoreWarningsView } from '../room/widgets/wired-ui/WiredUISafetyWarningView';
import { AirSettingsVolumeRow } from './AirSettingsVolumeRow';
import { SoundboardVolumeControl } from './SoundboardVolumeControl';
import { WordFilterSettingsView } from './WordFilterSettingsView';

type SettingsSection = null | 'audio' | 'chat' | 'other' | 'privacy' | 'wordfilter';
type VolumeAction = 'system_volume' | 'furni_volume' | 'trax_volume' | 'wired_volume' | 'soundboard_volume';

interface AirSettingsFrameProps {
    backLabel: string;
    children: ReactNode;
    onBack: () => void;
    /** Closes the settings altogether (the phone sheet's close button; on the desktop the Back of the menu does it). */
    onClose: () => void;
    title: string;
    variant: 'menu' | Exclude<SettingsSection, null>;
}

const AirSettingsFrame: FC<AirSettingsFrameProps> = ({ backLabel, children, onBack, onClose, title, variant }) => {
    const isHandheld = useIsHandheld();

    // Phone layout: the settings are a sheet in the phone's own look (HandheldSheetFrame, HandheldSettings.css). The menu is a
    // list of rows, every section a page of it with a way back; the rows and controls are the very ones of the desktop window.
    if (isHandheld) {
        return (
            <NativeTextTree>
                <DraggableWindow handheldSheet uniqueKey="user-settings">
                    <HandheldSheetFrame className={`octane-handheld-settings is-${variant}`} icon="icon-me-settings" title={title} onClose={onClose}>
                        {variant !== 'menu' && (
                            <div className="octane-handheld-settings__bar">
                                <BaseButton className="octane-handheld-settings__back" onClick={onBack} type="button">
                                    <svg aria-hidden="true" viewBox="0 0 16 16">
                                        <path d="M10 3 L5 8 L10 13" />
                                    </svg>
                                    <span>{backLabel}</span>
                                </BaseButton>
                            </div>
                        )}
                        <div className="octane-handheld-settings__page" data-testid="handheld-settings-page">
                            {children}
                        </div>
                    </HandheldSheetFrame>
                </DraggableWindow>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <DraggableWindow handheldScale={HANDHELD_TOUCH_FRAME_SCALE} handleSelector=".air-settings-window__title" uniqueKey="user-settings">
                <section
                    aria-label={title}
                    className={`user-settings-window air-settings-window air-settings-window--${variant} max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)]`}
                    role="dialog"
                >
                    <div aria-hidden="true" className="air-settings-window__chrome" />
                    <h2 className="air-settings-window__title">{title}</h2>
                    <div aria-hidden="true" className="air-settings-window__divider" />
                    {children}
                    <BaseButton className="air-settings-button air-settings-window__back" onClick={onBack} type="button">
                        {backLabel}
                    </BaseButton>
                </section>
            </DraggableWindow>
        </NativeTextTree>
    );
};

const clampVolume = (value: number) => Math.max(0, Math.min(100, Number(value)));

export const UserSettingsView: FC = () => {
    const uid = useId();
    const [isVisible, setIsVisible] = useState(false);
    const [section, setSection] = useState<SettingsSection>(null);
    const [returnToMenu, setReturnToMenu] = useState(false);
    const [userSettings, setUserSettings] = useState<OctaneSettingsEvent>(null);
    const [catalogPlaceMultipleObjects, setCatalogPlaceMultipleObjects] = useCatalogPlaceMultipleItems();
    const [avatarClickThrough, setAvatarClickThrough] = useAvatarClickThrough();
    const [roomWheelZoom, setRoomWheelZoom] = useRoomWheelZoom();
    const [catalogSkipPurchaseConfirmation, setCatalogSkipPurchaseConfirmation] = useCatalogSkipPurchaseConfirmation();
    const {
        density: catalogGridDensity,
        setDensity: setCatalogGridDensity,
        showTilePrices,
        setShowTilePrices
    } = useCatalogDisplayPreferences('density', 'setDensity', 'showTilePrices', 'setShowTilePrices');
    const [chatWindowEnabled, setChatWindowEnabled] = useChatWindow();
    const [keyboardMovement, setKeyboardMovement] = useKeyboardMovement();
    const [wiredKeyboardLayout, setWiredKeyboardLayout] = useWiredUIKeyboardLayout();
    const { updateWiredWhisperDisabled } = useWiredToolsActions();
    const { uiFlags } = useUserDataSnapshot();
    const [confirmsIgnoreWarnings, setConfirmsIgnoreWarnings] = useState(false);
    /** AIR OtherSettingsView: while a wired camera controls the view the camera choice has no effect, so it is greyed out. */
    const cameraControlled = useWiredCinematicStore((state) => state.controlled);
    const isHandheld = useIsHandheld();

    const closeView = useCallback(() => {
        setIsVisible(false);
        setReturnToMenu(false);
    }, []);

    const processAction = (type: string, value?: boolean | number) => {
        if (type === 'close_view') {
            closeView();
            return;
        }

        const clone = userSettings.clone();

        clone.flags = GetSessionDataManager()?.uiFlags ?? clone.flags;

        switch (type) {
            case 'oldchat':
                clone.oldChat = value as boolean;
                SendMessageComposer(new UserSettingsOldChatComposer(clone.oldChat));
                break;
            case 'room_invites':
                clone.roomInvites = value as boolean;
                SendMessageComposer(new UserSettingsRoomInvitesComposer(clone.roomInvites));
                break;
            case 'camera_follow':
                clone.cameraFollow = value as boolean;
                SendMessageComposer(new UserSettingsCameraFollowComposer(clone.cameraFollow));
                break;
            case 'online_status_visible':
                clone.onlineStatusVisible = value as boolean;
                SendMessageComposer(new UserSettingsPrivacyComposer(clone.onlineStatusVisible, clone.friendsCanFollow, clone.friendRequestsAllowed));
                break;
            case 'friends_can_follow':
                clone.friendsCanFollow = value as boolean;
                SendMessageComposer(new UserSettingsPrivacyComposer(clone.onlineStatusVisible, clone.friendsCanFollow, clone.friendRequestsAllowed));
                break;
            case 'friend_requests_allowed':
                clone.friendRequestsAllowed = value as boolean;
                SendMessageComposer(new UserSettingsPrivacyComposer(clone.onlineStatusVisible, clone.friendsCanFollow, clone.friendRequestsAllowed));
                break;
            case 'system_volume':
                clone.volumeSystem = clampVolume(value as number);
                break;
            case 'furni_volume':
                clone.volumeFurni = clampVolume(value as number);
                break;
            case 'trax_volume':
                clone.volumeTrax = clampVolume(value as number);
                break;
            case 'wired_volume':
                clone.volumeWired = clampVolume(value as number);
                break;
            case 'soundboard_volume':
                clone.volumeSoundboard = clampVolume(value as number);
                break;
            case 'chat_mode':
            case 'chat_bubble_width':
            case 'chat_scroll_speed':
                if (type === 'chat_mode') clone.chatMode = value as number;
                else if (type === 'chat_bubble_width') clone.chatBubbleWidth = value as number;
                else clone.chatScrollSpeed = value as number;
                SendMessageComposer(new UserSettingsChatPreferencesComposer(clone.chatMode, clone.chatBubbleWidth, clone.chatScrollSpeed));
                useUserChatPreferencesStore
                    .getState()
                    .setPreferences({ chatMode: clone.chatMode, bubbleWidth: clone.chatBubbleWidth, scrollSpeed: clone.chatScrollSpeed });
                break;
            case 'wired_whisper_disabled':
                clone.wiredWhisperDisabled = value as boolean;
                // The official wired menu preferences travel together: the store sends the stored ones
                // (playtest mode included) along, and keeps the switch for its own next save.
                updateWiredWhisperDisabled(clone.wiredWhisperDisabled);
                break;
        }

        setUserSettings(clone);
        DispatchMainEvent(clone);
    };

    const saveVolume = (type: VolumeAction, value: number) => {
        const committedValue = Math.round(clampVolume(value));

        if (type === 'soundboard_volume') {
            SendMessageComposer(new SoundboardSaveVolumeComposer(committedValue));
            return;
        }

        SendMessageComposer(
            new UserSettingsSoundComposer(
                type === 'system_volume' ? committedValue : Math.round(userSettings.volumeSystem),
                type === 'furni_volume' ? committedValue : Math.round(userSettings.volumeFurni),
                type === 'trax_volume' ? committedValue : Math.round(userSettings.volumeTrax),
                // The official save carries the WIRED volume as a 4th int.
                type === 'wired_volume' ? committedValue : Math.round(userSettings.volumeWired ?? 100)
            )
        );
    };

    // The soundboard panel sets its volume through here, so this window, the sound manager and the server agree.
    useUiEvent<SoundboardVolumeRequestEvent>(SoundboardVolumeRequestEvent.REQUEST, (event) => {
        if (!userSettings) return;

        processAction('soundboard_volume', event.volume);
        if (event.commit) saveVolume('soundboard_volume', event.volume);
    });

    const friendOnlinePreference = useFriendOnlineNotificationStore((state) => state.preference);
    const setFriendOnlinePreference = useFriendOnlineNotificationStore((state) => state.setPreference);

    useMessageEvent<UserSettingsEvent>(UserSettingsEvent, (event) => {
        const parser = event.getParser();
        const settingsEvent = new OctaneSettingsEvent();

        settingsEvent.volumeSystem = parser.volumeSystem;
        settingsEvent.volumeFurni = parser.volumeFurni;
        settingsEvent.volumeTrax = parser.volumeTrax;
        settingsEvent.volumeWired = parser.volumeWired ?? 100;
        settingsEvent.volumeSoundboard = parser.volumeSoundboard;
        settingsEvent.oldChat = parser.oldChat;
        settingsEvent.roomInvites = parser.roomInvites;
        setFriendOnlinePreference(parser.onlineIndicatorPreference);
        settingsEvent.cameraFollow = parser.cameraFollow;
        settingsEvent.flags = parser.flags;
        settingsEvent.chatType = parser.chatType;
        settingsEvent.onlineStatusVisible = parser.onlineStatusVisible;
        settingsEvent.friendsCanFollow = parser.friendsCanFollow;
        settingsEvent.friendRequestsAllowed = parser.friendRequestsAllowed;
        settingsEvent.wiredWhisperDisabled = parser.wiredWhisperDisabled;
        settingsEvent.chatMode = parser.chatMode;
        settingsEvent.chatBubbleWidth = parser.chatBubbleWidth;
        settingsEvent.chatScrollSpeed = parser.chatScrollSpeed;

        useUserChatPreferencesStore.getState().setPreferences({
            chatMode: parser.chatMode,
            bubbleWidth: parser.chatBubbleWidth,
            scrollSpeed: parser.chatScrollSpeed
        });

        setUserSettings(settingsEvent);
        DispatchMainEvent(settingsEvent);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setSection((parts[2] as SettingsSection) || null);
                        setReturnToMenu(false);
                        setIsVisible(true);
                        return;
                    case 'hide':
                        closeView();
                        return;
                    case 'toggle':
                        setSection((parts[2] as SettingsSection) || null);
                        setReturnToMenu(false);
                        setIsVisible((previousValue) => !previousValue);
                        return;
                }
            },
            eventUrlPrefix: 'user-settings/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [closeView]);

    useEffect(() => {
        if (userSettings) DispatchUiEvent(userSettings);
    }, [userSettings]);

    if (confirmsIgnoreWarnings && (!isVisible || section !== 'other')) setConfirmsIgnoreWarnings(false);

    if (!isVisible || !userSettings) return null;

    const backLabel = localizeWithFallback('widget.memenu.back', localizeWithFallback('generic.back', 'Back'));
    const muteLabel = localizeWithFallback('widget.memenu.settings.volume.mute', 'Mute');
    const maximumLabel = localizeWithFallback('widget.memenu.settings.volume.maximum', 'Maximum volume');
    // The account actions talk to the built-in CMS login API, which only works for a player who logged in
    // through it (that login hands the client an access token); an SSO login from another website has none.
    const hasBuiltInAccount = () => !!getAccessToken();

    const openAccountSection = (accountSection: 'password' | 'email' | 'username') => {
        CreateLinkEvent(`user-account-settings/show/${accountSection}`);
        closeView();
    };

    const openMenuSection = (nextSection: Exclude<SettingsSection, null>) => {
        setSection(nextSection);
        setReturnToMenu(true);
    };
    const handleBack = () => {
        if (section === 'wordfilter') {
            setSection('chat');
            return;
        }

        if (section && returnToMenu) {
            setSection(null);
            setReturnToMenu(false);
            return;
        }

        closeView();
    };

    if (section === null) {
        return (
            <NativeTextTree>
                <AirSettingsFrame
                    backLabel={backLabel}
                    onBack={closeView}
                    onClose={closeView}
                    title={localizeWithFallback('widget.memenu.settings', 'Settings')}
                    variant="menu"
                >
                    <div className="air-settings-menu__items">
                        <BaseButton className="air-settings-button" onClick={() => openMenuSection('audio')} type="button">
                            {localizeWithFallback('widget.memenu.settings.audio', 'Sound settings')}
                        </BaseButton>
                        <BaseButton
                            className="air-settings-button"
                            onClick={() => {
                                CreateLinkEvent('avatar-editor/show');
                                closeView();
                            }}
                            type="button"
                        >
                            {localizeWithFallback('widget.memenu.settings.character', 'Character settings')}
                        </BaseButton>
                        <BaseButton className="air-settings-button" onClick={() => openMenuSection('chat')} type="button">
                            {localizeWithFallback('widget.memenu.settings.chat', 'Chat settings')}
                        </BaseButton>
                        <BaseButton className="air-settings-button" onClick={() => openMenuSection('other')} type="button">
                            {localizeWithFallback('widget.memenu.settings.other', 'Other settings')}
                        </BaseButton>
                        <BaseButton className="air-settings-button" onClick={() => openMenuSection('privacy')} type="button">
                            {localizeWithFallback('privacy.settings.title', 'Game Privacy')}
                        </BaseButton>
                        <BaseButton
                            className="air-settings-button"
                            onClick={() => {
                                CreateLinkEvent('user-account-settings/show');
                                // On a phone the account sheet is the next page of this flow (its Back returns here), not a sheet on top.
                                if (isHandheld) closeView();
                            }}
                            type="button"
                        >
                            {localizeWithFallback('usersettings.open.title', 'User Settings')}
                        </BaseButton>
                        <BaseButton
                            className="air-settings-button"
                            onClick={() => {
                                CreateLinkEvent('translation-settings/toggle');
                                closeView();
                            }}
                            type="button"
                        >
                            {localizeWithFallback('purse.settings.translate', 'Translate')}
                        </BaseButton>
                    </div>
                </AirSettingsFrame>
            </NativeTextTree>
        );
    }

    if (section === 'audio') {
        return (
            <NativeTextTree>
                <AirSettingsFrame
                    backLabel={backLabel}
                    onBack={handleBack}
                    onClose={closeView}
                    title={localizeWithFallback('widget.memenu.settings.title', 'Settings')}
                    variant="audio"
                >
                    <div className="air-settings-audio__heading">{localizeWithFallback('widget.memenu.settings.volume', 'Adjust the sound volume')}</div>
                    <div className="air-settings-audio__rows">
                        <AirSettingsVolumeRow
                            id={`${uid}-volumeSystem`}
                            label={localizeWithFallback('widget.memenu.settings.volume.ui', 'System')}
                            maximumLabel={maximumLabel}
                            muteLabel={muteLabel}
                            value={userSettings.volumeSystem}
                            onChange={(value) => processAction('system_volume', value)}
                            onCommit={(value) => saveVolume('system_volume', value)}
                        />
                        <AirSettingsVolumeRow
                            id={`${uid}-volumeFurni`}
                            label={localizeWithFallback('widget.memenu.settings.volume.furni', 'Furni')}
                            maximumLabel={maximumLabel}
                            muteLabel={muteLabel}
                            value={userSettings.volumeFurni}
                            onChange={(value) => processAction('furni_volume', value)}
                            onCommit={(value) => saveVolume('furni_volume', value)}
                        />
                        <AirSettingsVolumeRow
                            id={`${uid}-volumeTrax`}
                            label={localizeWithFallback('widget.memenu.settings.volume.trax', 'Trax')}
                            maximumLabel={maximumLabel}
                            muteLabel={muteLabel}
                            value={userSettings.volumeTrax}
                            onChange={(value) => processAction('trax_volume', value)}
                            onCommit={(value) => saveVolume('trax_volume', value)}
                        />
                        <AirSettingsVolumeRow
                            id={`${uid}-volumeWired`}
                            label={localizeWithFallback('widget.memenu.settings.volume.wired', 'WIRED')}
                            maximumLabel={maximumLabel}
                            muteLabel={muteLabel}
                            value={userSettings.volumeWired ?? 100}
                            onChange={(value) => processAction('wired_volume', value)}
                            onCommit={(value) => saveVolume('wired_volume', value)}
                        />
                        <SoundboardVolumeControl
                            value={userSettings.volumeSoundboard}
                            onChange={(value) => processAction('soundboard_volume', value)}
                            onCommit={(value) => saveVolume('soundboard_volume', value)}
                        />
                    </div>
                </AirSettingsFrame>
            </NativeTextTree>
        );
    }

    if (section === 'chat') {
        return (
            <NativeTextTree>
                <AirSettingsFrame
                    backLabel={backLabel}
                    onBack={handleBack}
                    onClose={closeView}
                    title={localizeWithFallback('room.chat.settings.title', 'Chat settings')}
                    variant="chat"
                >
                    <p className="air-settings-chat__info">{localizeWithFallback('toolbar.chat.settings.info', 'Choose how chat appears for you.')}</p>
                    <div className="air-settings-chat__list">
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={userSettings.oldChat}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => processAction('oldchat', nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.chat.prefer.old.chat', 'Prefer old chat')}</span>
                        </label>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={chatWindowEnabled}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => setChatWindowEnabled(nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.enable.chat.window', 'Enable chat window')}</span>
                        </label>
                        <label className="air-settings-select-row">
                            <span>{localizeWithFallback('toolbar.chat.settings.mode', 'Chat mode')}</span>
                            <Select
                                aria-label={localizeWithFallback('toolbar.chat.settings.mode', 'Chat mode')}
                                value={userSettings.chatMode}
                                onChange={(event) => processAction('chat_mode', Number(event.target.value))}
                            >
                                <option value={RoomChatSettings.CHAT_MODE_FREE_FLOW}>
                                    {localizeWithFallback('toolbar.chat.settings.room_default', 'Room default')}
                                </option>
                                <option value={CHAT_MODE_OWN_FREE_FLOW}>
                                    {localizeWithFallback('navigator.roomsettings.chat.mode.free.flow', 'Free flow')}
                                </option>
                                <option value={RoomChatSettings.CHAT_MODE_LINE_BY_LINE}>
                                    {localizeWithFallback('navigator.roomsettings.chat.mode.line.by.line', 'Line by line')}
                                </option>
                            </Select>
                        </label>
                        <label className="air-settings-select-row">
                            <span>{localizeWithFallback('toolbar.chat.settings.bubble_width', 'Bubble width')}</span>
                            <Select
                                aria-label={localizeWithFallback('toolbar.chat.settings.bubble_width', 'Bubble width')}
                                value={userSettings.chatBubbleWidth}
                                onChange={(event) => processAction('chat_bubble_width', Number(event.target.value))}
                            >
                                <option value={RoomChatSettings.CHAT_BUBBLE_WIDTH_NORMAL}>
                                    {localizeWithFallback('toolbar.chat.settings.room_default', 'Room default')}
                                </option>
                                <option value={CHAT_OWN_NORMAL}>
                                    {localizeWithFallback('navigator.roomsettings.chat.bubbles.width.normal', 'Normal chat bubbles')}
                                </option>
                                <option value={RoomChatSettings.CHAT_BUBBLE_WIDTH_THIN}>
                                    {localizeWithFallback('navigator.roomsettings.chat.bubbles.width.thin', 'Thin chat bubbles')}
                                </option>
                                <option value={RoomChatSettings.CHAT_BUBBLE_WIDTH_WIDE}>
                                    {localizeWithFallback('navigator.roomsettings.chat.bubbles.width.wide', 'Wide chat bubbles')}
                                </option>
                            </Select>
                        </label>
                        <label className="air-settings-select-row">
                            <span>{localizeWithFallback('toolbar.chat.settings.scroll_speed', 'Scroll speed')}</span>
                            <Select
                                aria-label={localizeWithFallback('toolbar.chat.settings.scroll_speed', 'Scroll speed')}
                                value={userSettings.chatScrollSpeed}
                                onChange={(event) => processAction('chat_scroll_speed', Number(event.target.value))}
                            >
                                <option value={RoomChatSettings.CHAT_SCROLL_SPEED_NORMAL}>
                                    {localizeWithFallback('toolbar.chat.settings.room_default', 'Room default')}
                                </option>
                                <option value={CHAT_OWN_NORMAL}>
                                    {localizeWithFallback('navigator.roomsettings.chat.speed.normal', 'Scroll up normally')}
                                </option>
                                <option value={RoomChatSettings.CHAT_SCROLL_SPEED_SLOW}>
                                    {localizeWithFallback('navigator.roomsettings.chat.speed.slow', 'Scroll up slowly')}
                                </option>
                                <option value={RoomChatSettings.CHAT_SCROLL_SPEED_FAST}>
                                    {localizeWithFallback('navigator.roomsettings.chat.speed.fast', 'Scroll up fast')}
                                </option>
                            </Select>
                        </label>
                        <BaseButton className="air-settings-button" onClick={() => setSection('wordfilter')} type="button">
                            {localizeWithFallback('memenu.settings.wordfilter', 'Word filter')}
                        </BaseButton>
                    </div>
                </AirSettingsFrame>
            </NativeTextTree>
        );
    }

    if (section === 'wordfilter') {
        return (
            <NativeTextTree>
                <AirSettingsFrame
                    backLabel={backLabel}
                    onBack={handleBack}
                    onClose={closeView}
                    title={localizeWithFallback('memenu.settings.wordfilter.title', 'Word filter')}
                    variant="wordfilter"
                >
                    <WordFilterSettingsView />
                </AirSettingsFrame>
            </NativeTextTree>
        );
    }

    if (section === 'other') {
        return (
            <NativeTextTree>
                <AirSettingsFrame
                    backLabel={backLabel}
                    onBack={handleBack}
                    onClose={closeView}
                    title={localizeWithFallback('widget.memenu.other.settings.title', 'Other settings')}
                    variant="other"
                >
                    <div className="air-settings-other__list">
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={userSettings.roomInvites}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => processAction('room_invites', nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.ignore.room.invites', 'Ignore room invites')}</span>
                        </label>
                        <label className="air-settings-select-row">
                            <span>{localizeWithFallback('memenu.settings.other.friend.online.notification', 'Friend online notifications')}</span>
                            <Select
                                aria-label={localizeWithFallback('memenu.settings.other.friend.online.notification', 'Friend online notifications')}
                                value={friendOnlinePreference}
                                onChange={(event) => {
                                    const preference = Number(event.target.value);

                                    setFriendOnlinePreference(preference);
                                    SendMessageComposer(new UserSettingsOnlineIndicatorComposer(preference));
                                }}
                            >
                                <option value={0}>{localizeWithFallback('memenu.settings.other.friend.online.notification.0', 'Everyone')}</option>
                                <option value={1}>
                                    {localizeWithFallback('memenu.settings.other.friend.online.notification.1', 'Users in my relationship status')}
                                </option>
                                <option value={2}>{localizeWithFallback('memenu.settings.other.friend.online.notification.2', 'Nobody')}</option>
                            </Select>
                        </label>
                        <label className={cameraControlled ? 'air-settings-check-row is-disabled' : 'air-settings-check-row'}>
                            <Checkbox
                                checked={userSettings.cameraFollow}
                                className="air-settings-checkbox"
                                disabled={cameraControlled}
                                onCheckedChange={(nextChecked) => processAction('camera_follow', nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.disable.room.camera.follow', "Don't focus on own avatar")}</span>
                        </label>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={userSettings.wiredWhisperDisabled}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => processAction('wired_whisper_disabled', nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.disable.wired.whisper', 'Hide wired whisper messages')}</span>
                        </label>
                        {GetConfigurationValue<boolean>('wired.ui.safety.ignore.enabled', true) && (
                            <label className="air-settings-check-row">
                                <Checkbox
                                    checked={(uiFlags & WIRED_UI_WARNING_IGNORED_FLAG) !== 0}
                                    className="air-settings-checkbox"
                                    onCheckedChange={(nextChecked) =>
                                        nextChecked ? setConfirmsIgnoreWarnings(true) : GetSessionDataManager().setWiredUIWarningIgnored(false)
                                    }
                                />
                                <span>{localizeWithFallback('memenu.settings.other.ignore.wired.ui.warning', 'Skip custom window warnings')}</span>
                            </label>
                        )}
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={avatarClickThrough}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => setAvatarClickThrough(nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.avatar.clickthrough', 'Click through avatars')}</span>
                        </label>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={roomWheelZoom}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => setRoomWheelZoom(nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.room.wheel.zoom', 'Zoom the room with the mouse wheel')}</span>
                        </label>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={catalogPlaceMultipleObjects}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => setCatalogPlaceMultipleObjects(nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.place.multiple.objects', 'Place multiple catalog items')}</span>
                        </label>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={catalogSkipPurchaseConfirmation}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => setCatalogSkipPurchaseConfirmation(nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.skip.purchase.confirmation', 'Skip catalog purchase confirmation')}</span>
                        </label>
                        <label className="air-settings-select-row">
                            <span>{localizeWithFallback('memenu.settings.other.catalog.grid.density', 'Catalog item size')}</span>
                            <Select
                                aria-label={localizeWithFallback('memenu.settings.other.catalog.grid.density', 'Catalog item size')}
                                value={catalogGridDensity}
                                onChange={(event) => setCatalogGridDensity(event.target.value as 'compact' | 'standard' | 'large')}
                            >
                                <option value="compact">{localizeWithFallback('generic.compact', 'Compact')}</option>
                                <option value="standard">{localizeWithFallback('generic.standard', 'Standard')}</option>
                                <option value="large">{localizeWithFallback('generic.large', 'Large')}</option>
                            </Select>
                        </label>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={showTilePrices}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => setShowTilePrices(nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.catalog.show.prices', 'Show prices on catalog items')}</span>
                        </label>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={keyboardMovement}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => setKeyboardMovement(nextChecked)}
                            />
                            <span>{localizeWithFallback('memenu.settings.other.keyboard.movement', 'Move with the arrow keys')}</span>
                        </label>
                        <label className="air-settings-select-row">
                            <span>{localizeWithFallback('memenu.settings.other.keyboard_layout', 'Keyboard layout:')}</span>
                            <Select
                                aria-label={localizeWithFallback('memenu.settings.other.keyboard_layout', 'Keyboard layout:')}
                                value={wiredKeyboardLayout}
                                onChange={(event) => setWiredKeyboardLayout(Number(event.target.value))}
                            >
                                <option value={0}>{localizeWithFallback('memenu.settings.other.keyboard_layout.qwerty', 'QWERTY (default)')}</option>
                                <option value={1}>{localizeWithFallback('memenu.settings.other.keyboard_layout.azerty', 'AZERTY')}</option>
                                <option value={2}>{localizeWithFallback('memenu.settings.other.keyboard_layout.qwertz', 'QWERTZ')}</option>
                            </Select>
                        </label>
                    </div>
                    {confirmsIgnoreWarnings && (
                        <WiredUIIgnoreWarningsView
                            onCancel={() => setConfirmsIgnoreWarnings(false)}
                            onConfirm={() => {
                                setConfirmsIgnoreWarnings(false);
                                GetSessionDataManager().setWiredUIWarningIgnored(true);
                            }}
                        />
                    )}
                    {hasBuiltInAccount() && (
                        <div className="air-settings-other__account" data-testid="other-settings-account">
                            <span className="air-settings-other__account-title">{localizeWithFallback('usersettings.menu.section', 'Account')}</span>
                            <BaseButton className="air-settings-button" onClick={() => openAccountSection('password')} type="button">
                                {localizeWithFallback('usersettings.menu.password.title', 'Reset password')}
                            </BaseButton>
                            <BaseButton className="air-settings-button" onClick={() => openAccountSection('email')} type="button">
                                {localizeWithFallback('usersettings.menu.email.title', 'Change email')}
                            </BaseButton>
                            <BaseButton className="air-settings-button" onClick={() => openAccountSection('username')} type="button">
                                {localizeWithFallback('usersettings.menu.username.title', 'Change username')}
                            </BaseButton>
                        </div>
                    )}
                </AirSettingsFrame>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <AirSettingsFrame
                backLabel={backLabel}
                onBack={handleBack}
                onClose={closeView}
                title={localizeWithFallback('privacy.settings.title', 'Game Privacy')}
                variant="privacy"
            >
                <div className="air-settings-privacy__content">
                    <fieldset>
                        <legend>{localizeWithFallback('privacy.settings.online.title', 'Online status')}</legend>
                        <p>{localizeWithFallback('settings.privacy.online_status_description', 'Who can see your online status:')}</p>
                        <label className="air-settings-check-row">
                            <Radio
                                checked={userSettings.onlineStatusVisible}
                                className="air-settings-radio"
                                name="online-status-visibility"
                                onCheckedChange={() => processAction('online_status_visible', true)}
                            />
                            <span>{localizeWithFallback('settings.privacy.everyone', 'Everyone')}</span>
                        </label>
                        <label className="air-settings-check-row">
                            <Radio
                                checked={!userSettings.onlineStatusVisible}
                                className="air-settings-radio"
                                name="online-status-visibility"
                                onCheckedChange={() => processAction('online_status_visible', false)}
                            />
                            <span>{localizeWithFallback('settings.privacy.noone', 'Nobody')}</span>
                        </label>
                    </fieldset>
                    <fieldset>
                        <legend>{localizeWithFallback('privacy.settings.follow.title', 'Follow settings')}</legend>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={userSettings.friendsCanFollow}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => processAction('friends_can_follow', nextChecked)}
                            />
                            <span>{localizeWithFallback('settings.privacy.follow_description', 'My friends can follow me from one room to another')}</span>
                        </label>
                    </fieldset>
                    <fieldset>
                        <legend>{localizeWithFallback('privacy.settings.friend_requests.title', 'Friend requests')}</legend>
                        <label className="air-settings-check-row">
                            <Checkbox
                                checked={userSettings.friendRequestsAllowed}
                                className="air-settings-checkbox"
                                onCheckedChange={(nextChecked) => processAction('friend_requests_allowed', nextChecked)}
                            />
                            <span>{localizeWithFallback('settings.privacy.friend_requests_description', 'Other Habbos can send me a friend request')}</span>
                        </label>
                    </fieldset>
                </div>
            </AirSettingsFrame>
        </NativeTextTree>
    );
};
