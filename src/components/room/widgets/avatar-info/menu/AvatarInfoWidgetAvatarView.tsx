import {
    CreateLinkEvent,
    FlatControllerAddedEvent,
    FlatControllerRemovedEvent,
    GetRoomEngine,
    GetSessionDataManager,
    RoomControllerLevel,
    RoomObjectCategory,
    RoomObjectVariable,
    RoomUnitGiveHandItemComposer,
    SetRelationshipStatusComposer,
    TradingOpenComposer
} from '@octane/renderer';
import { type FC, useEffect, useEffectEvent, useMemo, useState } from 'react';
import {
    FaArrowLeft,
    FaBan,
    FaChevronLeft,
    FaChevronRight,
    FaCoins,
    FaCommentDots,
    FaDoorOpen,
    FaExchangeAlt,
    FaExclamationTriangle,
    FaFlag,
    FaHandHolding,
    FaHeart,
    FaHeartBroken,
    FaKey,
    FaMicrophone,
    FaMicrophoneSlash,
    FaSearch,
    FaShieldAlt,
    FaThumbsUp,
    FaTools,
    FaUserFriends,
    FaUserPlus,
    FaUserShield,
    FaVolumeMute,
    FaVolumeUp
} from 'react-icons/fa';
import {
    AMBASSADOR_MUTE_MINUTES,
    type AvatarInfoUser,
    canReplenishRespect,
    DispatchUiEvent,
    GetConfigurationValue,
    GetOwnRoomObject,
    GetUserProfile,
    GroupInvitationText,
    getMuteLabelKey,
    getTradeBlockedKey,
    isHousekeepingEnabled,
    LocalizeText,
    localizeWithFallback,
    MessengerFriend,
    NotificationAlertType,
    ReportType,
    RoomWidgetUpdateChatInputContentEvent,
    SendMessageComposer,
    shouldShowTrade
} from '../../../../../api';
import { Flex } from '../../../../../common';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import {
    inviteRoomUserToGroup,
    useFriends,
    useHasPermission,
    useHelp,
    useIsUserBlocked,
    useIsUserIgnored,
    useMessageEvent,
    useNotificationActions,
    usePurse,
    useRoom,
    useSessionInfo,
    useWiredTools
} from '../../../../../hooks';
import { useIsHandheld } from '../../../../../hooks/handheld/useHandheldLayout';
import { useGroupInvitationsStore } from '../../../../../state/groupInvitationsStore';
import { ContextMenuHeaderView } from '../../context-menu/ContextMenuHeaderView';
import { ContextMenuListItemView } from '../../context-menu/ContextMenuListItemView';
import { ContextMenuView } from '../../context-menu/ContextMenuView';

interface AvatarInfoWidgetAvatarViewProps {
    avatarInfo: AvatarInfoUser;
    onClose: () => void;
}

const MODE_NORMAL = 0;
const MODE_MODERATE = 1;
const MODE_MODERATE_BAN = 2;
const MODE_MODERATE_MUTE = 3;
const MODE_AMBASSADOR = 4;
const MODE_AMBASSADOR_MUTE = 5;
const MODE_RELATIONSHIP = 6;

const DUCKETS = 0;

export const AvatarInfoWidgetAvatarView: FC<AvatarInfoWidgetAvatarViewProps> = (props) => {
    const { avatarInfo = null, onClose = null } = props;
    const [mode, setMode] = useState(MODE_NORMAL);
    const { canRequestFriend = null, getFriend = null } = useFriends('canRequestFriend', 'getFriend');
    const canSetRelationship = !!getFriend(avatarInfo.webID) && GetConfigurationValue<boolean>('relationship.status.enabled', true) !== false;
    const { report = null } = useHelp('report');
    const { roomSession = null } = useRoom('roomSession');
    const isInvitingOwnerOnly = useGroupInvitationsStore((state) => state.ownerOnlyGroupIds.includes(roomSession?.groupId ?? 0));
    const { userRespectRemaining = 0, respectReplenishesLeft = 0, respectUser = null, replenishRespect = null } = useSessionInfo();
    const { showConfirm = null, simpleAlert = null } = useNotificationActions();
    const { getCurrencyAmount = null } = usePurse('getCurrencyAmount');
    const { openInspectionForUser, showInspectButton } = useWiredTools('openInspectionForUser', 'showInspectButton');
    const canOpenHousekeeping = useHasPermission('acc_housekeeping') && isHousekeepingEnabled();
    // Reactive: the menu auto-flips Ignore <-> Unignore if the state
    // changes while the popup is open. Direct snapshot hook call
    // scope here) so useSyncExternalStore installs against the real
    // React dispatcher.
    const isIgnored = useIsUserIgnored(avatarInfo.webID);
    const isBlocked = useIsUserBlocked(avatarInfo.webID);
    const isHandheld = useIsHandheld();
    // Reactive controller level: starts from the cached value at popup
    // open time, then updates from FlatControllerAdded/Removed events
    // and from optimistic clicks so the Give/Remove Rights buttons flip
    // instantly without waiting for a server roundtrip.
    const [controllerLevel, setControllerLevel] = useState(avatarInfo.targetRoomControllerLevel);

    useMessageEvent<FlatControllerAddedEvent>(FlatControllerAddedEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.data.userId !== avatarInfo.webID) return;

        setControllerLevel(RoomControllerLevel.GUEST);
    });

    useMessageEvent<FlatControllerRemovedEvent>(FlatControllerRemovedEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.userId !== avatarInfo.webID) return;

        setControllerLevel(RoomControllerLevel.NONE);
    });

    const isShowGiveRights = useMemo(() => {
        return avatarInfo.amIOwner && controllerLevel < RoomControllerLevel.GUEST && !avatarInfo.isGuildRoom;
    }, [avatarInfo, controllerLevel]);

    const isShowRemoveRights = useMemo(() => {
        return avatarInfo.amIOwner && controllerLevel === RoomControllerLevel.GUEST && !avatarInfo.isGuildRoom;
    }, [avatarInfo, controllerLevel]);

    // AIR AvatarInfoWidgetHandler.canInviteToGroup: a group's room, another user who is not ignored and not in the
    // group (roomGroupRole 0), and me an admin (1, unless
    // only the owner of this private group invites) or the owner (2) of it.
    const canInviteToGroup = (() => {
        if (!avatarInfo.isGuildRoom || isBlocked || isIgnored || !roomSession?.userDataManager) return false;

        const ownUserId = GetSessionDataManager().userId;

        if (avatarInfo.webID === ownUserId) return false;

        const target = roomSession.userDataManager.getUserData(avatarInfo.webID);
        const me = roomSession.userDataManager.getUserData(ownUserId);

        return !!target && !!me && (target.roomGroupRole ?? 0) === 0 && ((me.roomGroupRole === 1 && !isInvitingOwnerOnly) || me.roomGroupRole === 2);
    })();

    const moderateMenuHasContent = useMemo(() => {
        return avatarInfo.canBeKicked || avatarInfo.canBeBanned || avatarInfo.canBeMuted || isShowGiveRights || isShowRemoveRights || canInviteToGroup;
    }, [isShowGiveRights, isShowRemoveRights, avatarInfo, canInviteToGroup]);

    // AIR AvatarMenuView: give needs handitem.give.enabled and the room's hand-item flag (ConfigurationItemStates) off.
    const canGiveHandItem = useMemo(() => {
        if (!GetConfigurationValue('handitem.give.enabled', true) || GetRoomEngine().activeRoomHasHanditemControlBlocked) return false;

        let flag = false;

        const roomObject = GetOwnRoomObject();

        if (roomObject) {
            const carryId = roomObject.model.getValue<number>(RoomObjectVariable.FIGURE_CARRY_OBJECT);

            if (carryId > 0 && carryId < 999999) flag = true;
        }

        return flag;
    }, []);

    const tradeBlockedKey = getTradeBlockedKey(avatarInfo.canTrade, avatarInfo.canTradeReason);

    // Flash asks first: the replenish costs duckets and works once a day.
    const askReplenishRespect = () => {
        const cost = GetConfigurationValue<number>('respect.replenish_cost_duckets', 50);

        if (cost > 0 && getCurrencyAmount(DUCKETS) < cost) {
            simpleAlert(
                LocalizeText('respect.replenish.not_enough_duckets.desc', ['amount'], [cost.toString()]),
                NotificationAlertType.DEFAULT,
                null,
                null,
                LocalizeText('respect.replenish.not_enough_duckets.title')
            );
            return;
        }

        showConfirm(
            LocalizeText('respect.replenish.desc', ['amount'], [cost.toString()]),
            () => replenishRespect(),
            null,
            null,
            null,
            LocalizeText('respect.replenish.title')
        );
    };

    const processAction = (name: string) => {
        let hideMenu = true;

        if (name) {
            switch (name) {
                case 'moderate':
                    hideMenu = false;
                    setMode(MODE_MODERATE);
                    break;
                case 'ban':
                    hideMenu = false;
                    setMode(MODE_MODERATE_BAN);
                    break;
                case 'mute':
                    hideMenu = false;
                    setMode(MODE_MODERATE_MUTE);
                    break;
                case 'ambassador':
                    hideMenu = false;
                    setMode(MODE_AMBASSADOR);
                    break;
                case 'ambassador_mute':
                    hideMenu = false;
                    setMode(MODE_AMBASSADOR_MUTE);
                    break;
                case 'back_moderate':
                    hideMenu = false;
                    setMode(MODE_MODERATE);
                    break;
                case 'back_ambassador':
                    hideMenu = false;
                    setMode(MODE_AMBASSADOR);
                    break;
                case 'back':
                    hideMenu = false;
                    setMode(MODE_NORMAL);
                    break;
                case 'open_profile':
                    GetUserProfile(avatarInfo.webID);
                    break;
                case 'whisper':
                    DispatchUiEvent(new RoomWidgetUpdateChatInputContentEvent(RoomWidgetUpdateChatInputContentEvent.WHISPER, avatarInfo.name));
                    break;
                case 'friend':
                    CreateLinkEvent(`friends/request/${avatarInfo.webID}/${avatarInfo.name}`);
                    break;
                case 'relationship':
                    hideMenu = false;
                    setMode(MODE_RELATIONSHIP);
                    break;
                case 'replenish_respect':
                    askReplenishRespect();
                    break;
                case 'respect': {
                    respectUser(avatarInfo.webID);

                    if (userRespectRemaining - 1 >= 1) hideMenu = false;
                    break;
                }
                case 'ignore':
                    GetSessionDataManager().ignoreUser(avatarInfo.webID);
                    break;
                case 'unignore':
                    GetSessionDataManager().unignoreUser(avatarInfo.webID);
                    break;
                case 'kick':
                    roomSession.sendKickMessage(avatarInfo.webID);
                    break;
                case 'ban_hour':
                    roomSession.sendBanMessage(avatarInfo.webID, 'RWUAM_BAN_USER_HOUR');
                    break;
                case 'ban_day':
                    roomSession.sendBanMessage(avatarInfo.webID, 'RWUAM_BAN_USER_DAY');
                    break;
                case 'perm_ban':
                    roomSession.sendBanMessage(avatarInfo.webID, 'RWUAM_BAN_USER_PERM');
                    break;
                case 'mute_2min':
                    roomSession.sendMuteMessage(avatarInfo.webID, 2);
                    break;
                case 'mute_5min':
                    roomSession.sendMuteMessage(avatarInfo.webID, 5);
                    break;
                case 'mute_10min':
                    roomSession.sendMuteMessage(avatarInfo.webID, 10);
                    break;
                case 'give_rights':
                    roomSession.sendGiveRightsMessage(avatarInfo.webID);
                    setControllerLevel(RoomControllerLevel.GUEST);
                    hideMenu = false;
                    setMode(MODE_MODERATE);
                    break;
                case 'remove_rights':
                    roomSession.sendTakeRightsMessage(avatarInfo.webID);
                    setControllerLevel(RoomControllerLevel.NONE);
                    hideMenu = false;
                    setMode(MODE_MODERATE);
                    break;
                case 'invite_to_group':
                    inviteRoomUserToGroup(avatarInfo.webID);
                    break;
                case 'trade':
                    if (tradeBlockedKey) {
                        hideMenu = false;
                        break;
                    }

                    SendMessageComposer(new TradingOpenComposer(avatarInfo.roomIndex));
                    break;
                case 'report':
                    report(ReportType.BULLY, { reportedUserId: avatarInfo.webID });
                    break;
                case 'housekeeping':
                    CreateLinkEvent(`housekeeping/user/${avatarInfo.webID}/${encodeURIComponent(avatarInfo.name)}/${encodeURIComponent(avatarInfo.figure)}`);
                    break;
                case 'inspect':
                    openInspectionForUser(avatarInfo.roomIndex);
                    break;
                case 'pass_hand_item':
                    SendMessageComposer(new RoomUnitGiveHandItemComposer(avatarInfo.webID));
                    break;
                case 'ambassador_alert':
                    roomSession.sendAmbassadorAlertMessage(avatarInfo.webID);
                    break;
                case 'ambassador_kick':
                    roomSession.sendKickMessage(avatarInfo.webID);
                    break;
                case 'ambassador_unmute':
                    roomSession.sendUnmuteMessage(avatarInfo.webID);
                    break;
                case 'rship_heart':
                    SendMessageComposer(new SetRelationshipStatusComposer(avatarInfo.webID, MessengerFriend.RELATIONSHIP_HEART));
                    break;
                case 'rship_smile':
                    SendMessageComposer(new SetRelationshipStatusComposer(avatarInfo.webID, MessengerFriend.RELATIONSHIP_SMILE));
                    break;
                case 'rship_bobba':
                    SendMessageComposer(new SetRelationshipStatusComposer(avatarInfo.webID, MessengerFriend.RELATIONSHIP_BOBBA));
                    break;
                case 'rship_none':
                    SendMessageComposer(new SetRelationshipStatusComposer(avatarInfo.webID, MessengerFriend.RELATIONSHIP_NONE));
                    break;
                default:
                    if (name.startsWith('ambassador_mute_')) {
                        const minutes = Number(name.substring('ambassador_mute_'.length));

                        if (AMBASSADOR_MUTE_MINUTES.includes(minutes)) roomSession.sendMuteMessage(avatarInfo.webID, minutes);
                    }
                    break;
            }
        }

        if (hideMenu) onClose();
    };

    // Once per user shown, as the infostand does: every figure, motto or badge update of the same user is a new
    // avatarInfo object, and keyed on it the open submenu jumped back to the main list and the rights level fell back
    // to the stale one (so "Give rights" came back after it was given). FlatControllerAdded/Removed keep it current.
    const onUserChange = useEffectEvent(() => {
        setMode(MODE_NORMAL);
        setControllerLevel(avatarInfo.targetRoomControllerLevel);
    });

    useEffect(() => onUserChange(), [avatarInfo.webID]);

    return (
        <NativeTextTree>
            <ContextMenuView
                category={RoomObjectCategory.UNIT}
                classNames={['octane-avatar-action-menu', 'octane-avatar-action-menu--own', 'octane-avatar-action-menu--widget']}
                collapsable={true}
                freezePositionOnHover={true}
                maximumVerticalLeadRatio={0.05}
                objectId={avatarInfo.roomIndex}
                showCaretIcon={false}
                tallAvatarOffset={25}
                userType={avatarInfo.userType}
                onClose={onClose}
            >
                <ContextMenuHeaderView className="cursor-pointer" onClick={() => GetUserProfile(avatarInfo.webID)}>
                    {isBlocked ? <i>{localizeWithFallback('infostand.blocked_user', 'Blocked user')}</i> : avatarInfo.name}
                </ContextMenuHeaderView>
                <div className="air-avatar-menu-buttons">
                    {mode === MODE_NORMAL && (
                        <>
                            {isBlocked && !isHandheld && (
                                <ContextMenuListItemView onClick={() => processAction('open_profile')}>
                                    {localizeWithFallback('infostand.button.open_profile', 'Open profile')}
                                </ContextMenuListItemView>
                            )}
                            {!isBlocked && canRequestFriend(avatarInfo.webID) && (
                                <ContextMenuListItemView icon={<FaUserPlus />} onClick={() => processAction('friend')}>
                                    {LocalizeText('infostand.button.friend')}
                                </ContextMenuListItemView>
                            )}
                            {!isBlocked &&
                                shouldShowTrade(avatarInfo.canTrade, isBlocked, GetConfigurationValue<boolean>('talent.track.citizenship.enabled', true)) && (
                                    <ContextMenuListItemView
                                        disabled={!!tradeBlockedKey}
                                        title={tradeBlockedKey ? LocalizeText(tradeBlockedKey) : undefined}
                                        icon={<FaExchangeAlt />}
                                        onClick={() => processAction('trade')}
                                    >
                                        {LocalizeText('infostand.button.trade')}
                                    </ContextMenuListItemView>
                                )}
                            {!isBlocked && (
                                <ContextMenuListItemView icon={<FaCommentDots />} onClick={() => processAction('whisper')}>
                                    {LocalizeText('infostand.button.whisper')}
                                </ContextMenuListItemView>
                            )}
                            {!isBlocked && userRespectRemaining > 0 && (
                                <ContextMenuListItemView icon={<FaThumbsUp />} onClick={() => processAction('respect')}>
                                    {LocalizeText('infostand.button.respect', ['count'], [userRespectRemaining.toString()])}
                                </ContextMenuListItemView>
                            )}
                            {!isBlocked && canReplenishRespect(userRespectRemaining, respectReplenishesLeft) && (
                                <ContextMenuListItemView icon={<FaCoins />} onClick={() => processAction('replenish_respect')}>
                                    {LocalizeText('infostand.button.replenish_respect')}
                                </ContextMenuListItemView>
                            )}
                            {!isBlocked && canSetRelationship && (
                                <ContextMenuListItemView icon={<FaHeart />} onClick={() => processAction('relationship')}>
                                    {LocalizeText('infostand.link.relationship')}
                                    <FaChevronRight className="right fa-icon" />
                                </ContextMenuListItemView>
                            )}
                            {!isBlocked && !isIgnored && (
                                <ContextMenuListItemView icon={<FaVolumeMute />} onClick={() => processAction('ignore')}>
                                    {LocalizeText('infostand.button.ignore')}
                                </ContextMenuListItemView>
                            )}
                            {!isBlocked && isIgnored && (
                                <ContextMenuListItemView icon={<FaVolumeUp />} onClick={() => processAction('unignore')}>
                                    {LocalizeText('infostand.button.unignore')}
                                </ContextMenuListItemView>
                            )}
                            {!isBlocked && (
                                <ContextMenuListItemView icon={<FaFlag />} onClick={() => processAction('report')}>
                                    {LocalizeText('infostand.button.report')}
                                </ContextMenuListItemView>
                            )}
                            {showInspectButton && (
                                <ContextMenuListItemView icon={<FaSearch />} onClick={() => processAction('inspect')}>
                                    {localizeWithFallback('octane.room.inspect', 'Inspect')}
                                </ContextMenuListItemView>
                            )}
                            {moderateMenuHasContent && (
                                <ContextMenuListItemView icon={<FaShieldAlt />} onClick={() => processAction('moderate')}>
                                    <FaChevronRight className="right fa-icon" />
                                    {LocalizeText('infostand.link.moderate')}
                                </ContextMenuListItemView>
                            )}
                            {canOpenHousekeeping && (
                                <ContextMenuListItemView icon={<FaTools />} onClick={() => processAction('housekeeping')}>
                                    {LocalizeText('housekeeping.menu.open_user')}
                                </ContextMenuListItemView>
                            )}
                            {avatarInfo.isAmbassador && (
                                <ContextMenuListItemView icon={<FaUserShield />} onClick={() => processAction('ambassador')}>
                                    <FaChevronRight className="right fa-icon" />
                                    {LocalizeText('infostand.link.ambassador')}
                                </ContextMenuListItemView>
                            )}
                            {canGiveHandItem && (
                                <ContextMenuListItemView icon={<FaHandHolding />} onClick={() => processAction('pass_hand_item')}>
                                    {LocalizeText('avatar.widget.pass_hand_item')}
                                </ContextMenuListItemView>
                            )}
                        </>
                    )}
                    {mode === MODE_MODERATE && (
                        <>
                            {avatarInfo.canBeKicked && (
                                <ContextMenuListItemView icon={<FaDoorOpen />} tone="danger" onClick={() => processAction('kick')}>
                                    {LocalizeText('infostand.button.kick')}
                                </ContextMenuListItemView>
                            )}
                            {avatarInfo.canBeMuted && (
                                <ContextMenuListItemView icon={<FaMicrophoneSlash />} onClick={() => processAction('mute')}>
                                    <FaChevronRight className="right fa-icon" />
                                    {LocalizeText('infostand.button.mute')}
                                </ContextMenuListItemView>
                            )}
                            {avatarInfo.canBeBanned && (
                                <ContextMenuListItemView icon={<FaBan />} tone="danger" onClick={() => processAction('ban')}>
                                    <FaChevronRight className="right fa-icon" />
                                    {LocalizeText('infostand.button.ban')}
                                </ContextMenuListItemView>
                            )}
                            {isShowGiveRights && (
                                <ContextMenuListItemView icon={<FaKey />} onClick={() => processAction('give_rights')}>
                                    {LocalizeText('infostand.button.giverights')}
                                </ContextMenuListItemView>
                            )}
                            {isShowRemoveRights && (
                                <ContextMenuListItemView icon={<FaKey />} tone="danger" onClick={() => processAction('remove_rights')}>
                                    {LocalizeText('infostand.button.removerights')}
                                </ContextMenuListItemView>
                            )}
                            {canInviteToGroup && (
                                <ContextMenuListItemView icon={<FaUserFriends />} onClick={() => processAction('invite_to_group')}>
                                    {GroupInvitationText.inviteToGroup()}
                                </ContextMenuListItemView>
                            )}
                            <ContextMenuListItemView icon={<FaArrowLeft />} onClick={() => processAction('back')}>
                                <FaChevronLeft className="left fa-icon" />
                                {LocalizeText('generic.back')}
                            </ContextMenuListItemView>
                        </>
                    )}
                    {mode === MODE_MODERATE_BAN && (
                        <>
                            <ContextMenuListItemView icon={<FaBan />} tone="danger" onClick={() => processAction('ban_hour')}>
                                {LocalizeText('infostand.button.ban_hour')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaBan />} tone="danger" onClick={() => processAction('ban_day')}>
                                {LocalizeText('infostand.button.ban_day')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaBan />} tone="danger" onClick={() => processAction('perm_ban')}>
                                {LocalizeText('infostand.button.perm_ban')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaArrowLeft />} onClick={() => processAction('back_moderate')}>
                                <FaChevronLeft className="left fa-icon" />
                                {LocalizeText('generic.back')}
                            </ContextMenuListItemView>
                        </>
                    )}
                    {mode === MODE_MODERATE_MUTE && (
                        <>
                            <ContextMenuListItemView icon={<FaMicrophoneSlash />} onClick={() => processAction('mute_2min')}>
                                {LocalizeText('infostand.button.mute_2min')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaMicrophoneSlash />} onClick={() => processAction('mute_5min')}>
                                {LocalizeText('infostand.button.mute_5min')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaMicrophoneSlash />} onClick={() => processAction('mute_10min')}>
                                {LocalizeText('infostand.button.mute_10min')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaArrowLeft />} onClick={() => processAction('back_moderate')}>
                                <FaChevronLeft className="left fa-icon" />
                                {LocalizeText('generic.back')}
                            </ContextMenuListItemView>
                        </>
                    )}
                    {mode === MODE_AMBASSADOR && (
                        <>
                            <ContextMenuListItemView icon={<FaExclamationTriangle />} onClick={() => processAction('ambassador_alert')}>
                                {LocalizeText('infostand.button.alert')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaDoorOpen />} tone="danger" onClick={() => processAction('ambassador_kick')}>
                                {LocalizeText('infostand.button.kick')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaMicrophoneSlash />} onClick={() => processAction('ambassador_mute')}>
                                {LocalizeText('infostand.button.mute')}
                                <FaChevronRight className="right fa-icon" />
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaMicrophone />} onClick={() => processAction('ambassador_unmute')}>
                                {LocalizeText('infostand.button.unmute')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaArrowLeft />} onClick={() => processAction('back')}>
                                <FaChevronLeft className="left fa-icon" />
                                {LocalizeText('generic.back')}
                            </ContextMenuListItemView>
                        </>
                    )}
                    {mode === MODE_AMBASSADOR_MUTE && (
                        <>
                            {AMBASSADOR_MUTE_MINUTES.map((minutes) => (
                                <ContextMenuListItemView key={minutes} onClick={() => processAction(`ambassador_mute_${minutes}`)}>
                                    {LocalizeText(getMuteLabelKey(minutes))}
                                </ContextMenuListItemView>
                            ))}
                            <ContextMenuListItemView icon={<FaArrowLeft />} onClick={() => processAction('back_ambassador')}>
                                <FaChevronLeft className="left fa-icon" />
                                {LocalizeText('generic.back')}
                            </ContextMenuListItemView>
                        </>
                    )}
                    {mode === MODE_RELATIONSHIP && (
                        <>
                            <Flex className="menu-list-split-3">
                                <ContextMenuListItemView onClick={() => processAction('rship_heart')}>
                                    <div className="octane-friends-spritesheet icon-heart cursor-pointer" />
                                </ContextMenuListItemView>
                                <ContextMenuListItemView onClick={() => processAction('rship_smile')}>
                                    <div className="octane-friends-spritesheet icon-smile cursor-pointer" />
                                </ContextMenuListItemView>
                                <ContextMenuListItemView onClick={() => processAction('rship_bobba')}>
                                    <div className="octane-friends-spritesheet icon-bobba cursor-pointer" />
                                </ContextMenuListItemView>
                            </Flex>
                            <ContextMenuListItemView icon={<FaHeartBroken />} onClick={() => processAction('rship_none')}>
                                {LocalizeText('avatar.widget.clear_relationship')}
                            </ContextMenuListItemView>
                            <ContextMenuListItemView icon={<FaArrowLeft />} onClick={() => processAction('back')}>
                                <FaChevronLeft className="left fa-icon" />
                                {LocalizeText('generic.back')}
                            </ContextMenuListItemView>
                        </>
                    )}
                </div>
            </ContextMenuView>
        </NativeTextTree>
    );
};
