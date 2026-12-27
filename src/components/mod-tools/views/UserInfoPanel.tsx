import {
    CreateLinkEvent,
    GetConfiguration,
    GetModeratorUserInfoMessageComposer,
    type ModeratorInitData,
    type ModeratorUserInfoData,
    ModeratorUserInfoEvent
} from '@octane/renderer';
import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import { isHousekeepingEnabled, localizeWithFallback, OpenUrl, SendMessageComposer } from '../../../api';
import userInfoXml from '../../../assets/mod-tools/xml/user_info.xml?raw';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useHasPermission, useMessageEvent, useRoomUserListSnapshot } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import type { HandheldModFact } from '../handheld/HandheldModPage';
import { HandheldModUserInfoPanel } from '../handheld/HandheldModUserInfoView';
import { findNativeNode, type NativeNode, nativeCaption, nativeNumber, parseNativeLayout } from '../native/NativeLayout';
import { Native0Border, Native0Button, Native0Text } from '../native/NativeWindow0';
import { USER_RECORD_KIND, type UserRecordKind } from './UserRecordsView';

const rectOf = (node: NativeNode) => ({
    x: nativeNumber(node, 'x'),
    y: nativeNumber(node, 'y'),
    width: nativeNumber(node, 'width'),
    height: nativeNumber(node, 'height')
});
const SHADE = 0xa2d6ea;
/** AIR's width of the panel's buttons. */
const BUTTON_WIDTH = 80;
/** A button label needs this much more than its own width: centred with 5px on both sides. */
const BUTTON_LABEL_ROOM = 10;

// Classic UserInfoCtrl (og) time format: seconds below two minutes, minutes below two hours, hours below two days, days below two years, then years.
const formatTime = (seconds: number): string => {
    if (seconds < 120) return `${seconds} secs ago`;
    if (seconds < 7200) return `${Math.round(seconds / 60)} mins ago`;
    if (seconds < 172800) return `${Math.round(seconds / 3600)} hours ago`;
    if (seconds < 63072000) return `${Math.round(seconds / 86400)} days ago`;

    return `${Math.round(seconds / 31536000)} years ago`;
};

export interface UserInfoPanelProps {
    userId: number;
    settings: ModeratorInitData;
    onOpenChatlog: () => void;
    onOpenSendMessage: (userName: string) => void;
    onOpenModAction: (userName: string) => void;
    onOpenRoomVisits: () => void;
    /** Opens the in-client records window of this user for one kind (cautions, bans, banned accounts, trade locks). */
    onOpenRecords: (kind: UserRecordKind, userName: string) => void;
    /** Phone: the panel is the whole page (the user info window) and names it after the user. */
    handheldPageTitle?: boolean;
    /**
     * The user info window lets the panel grow: its buttons become as wide as their (translated) labels need and the panel reports how much wider it
     * got, so the window grows with it. Without it (the issue handler's fixed panels) the buttons keep AIR's 80px.
     */
    onExtraWidth?: (extra: number) => void;
}

// Classic v75 UserInfoCtrl (og): the user_info border with its fields and buttons. It is the content of the user info window (X5) and of the caller / reported panels of the issue handler: GetModeratorUserInfo(userId) goes out when the window opens, the fields stay hidden behind "Loading..."
// until the answer for this user arrives; the sanction counts show a "view" link when they are above zero, which opens the records window of that kind. Kept from the earlier user info: "Online" also says when the
// user is in the moderator's room, and the free space under the buttons holds a refresh button.
export const UserInfoPanel: FC<UserInfoPanelProps> = ({
    userId,
    settings,
    onOpenChatlog,
    onOpenSendMessage,
    onOpenModAction,
    onOpenRoomVisits,
    onOpenRecords,
    handheldPageTitle = false,
    onExtraWidth
}) => {
    const isHandheld = useIsHandheld();
    const frame = useMemo(() => parseNativeLayout(userInfoXml), []);
    const fields = useMemo(() => findNativeNode(frame, 'fields'), [frame]);
    const buttons = useMemo(() => findNativeNode(frame, 'buttons'), [frame]);
    const [data, setData] = useState<ModeratorUserInfoData>(null);
    const requestedRef = useRef(false);
    const roomUserList = useRoomUserListSnapshot();
    const roomUser = useMemo(() => roomUserList.find((user) => user && user.webID === userId) ?? null, [roomUserList, userId]);
    const refresh = () => SendMessageComposer(new GetModeratorUserInfoMessageComposer(userId));
    // "Habbo Info" is the classic link to the hotel's external moderation tool. When the hotel has
    // no `habboinfotool.url` the button used to do nothing at all, silently; the in-client
    // housekeeping user page holds the same information, so it takes over. Its gate is the one
    // HousekeepingView applies to `housekeeping/user/<id>`: the master switch, acc_housekeeping and
    // the users area - the link is dropped without them, which would be the silent no-op again.
    // The two permission hooks are read separately: && would skip the second call on some renders.
    const holdsHousekeeping = useHasPermission('acc_housekeeping');
    const holdsHousekeepingUsers = useHasPermission('acc_hk_users');
    const canOpenHousekeepingUser = holdsHousekeeping && holdsHousekeepingUsers && isHousekeepingEnabled();
    const habboInfoToolUrl = GetConfiguration().getValue<string>('habboinfotool.url', '');
    const openHabboInfo = () => {
        if (habboInfoToolUrl) {
            OpenUrl(`${habboInfoToolUrl}${data.userName}`);
            return;
        }

        // Only the id: HousekeepingView looks the user up, and the optional name / figure of the
        // link are a painting shortcut for the avatar menu, which already holds both.
        CreateLinkEvent(`housekeeping/user/${userId}`);
    };

    useEffect(() => {
        // one request per opened window (a development double effect run must not send it twice)
        if (requestedRef.current) return;

        requestedRef.current = true;
        SendMessageComposer(new GetModeratorUserInfoMessageComposer(userId));
    }, [userId]);

    useMessageEvent<ModeratorUserInfoEvent>(ModeratorUserInfoEvent, (event) => {
        const parser = event.getParser();

        if (parser?.data?.userId === userId) setData(parser.data);
    });

    const [labelWidths, setLabelWidths] = useState<Record<string, number>>({});
    const measure = (key: string) => (width: number) => setLabelWidths((current) => (current[key] === width ? current : { ...current, [key]: width }));
    const grows = !!onExtraWidth;
    const buttonWidth = grows ? Math.max(BUTTON_WIDTH, Math.max(0, ...Object.values(labelWidths)) + BUTTON_LABEL_ROOM) : BUTTON_WIDTH;
    const extra = buttonWidth - BUTTON_WIDTH;
    const onExtraWidthRef = useRef(onExtraWidth);

    onExtraWidthRef.current = onExtraWidth;

    useEffect(() => onExtraWidthRef.current?.(extra), [extra]);

    const box = { ...rectOf(frame), width: rectOf(frame).width + extra };
    const fieldsAt = { ...rectOf(fields), width: rectOf(fields).width + extra };
    const text = (node: NativeNode) => nativeCaption(node);
    const button = (name: string) => rectOf(findNativeNode(buttons, name));
    const caption = (name: string) => text(findNativeNode(fields, name));
    const at = (name: string) => rectOf(findNativeNode(fields, name));
    // Sanction age: the last sanction time turns red for forty-eight hours, fading with the age.
    const sanctionColor = data?.lastSanctionTime && data.sanctionAgeHours <= 48 ? Math.trunc((255 * (48 - data.sanctionAgeHours)) / 48) << 16 : 0;
    const canMessage = settings.alertPermission;
    const canModAction = (settings.alertPermission || settings.kickPermission || settings.banPermission) && data?.primaryEmailAddress !== 'No identity';
    const countRow = (name: string, value: number, linkName?: string, onLink?: () => void, linkBackground = SHADE) => (
        <>
            <Native0Text text={`${value}`} width={at(name).width} x={at(name).x} y={at(name).y} />
            {linkName && value > 0 && (
                <Native0Text
                    background={linkBackground}
                    bold
                    text="view"
                    underline
                    width={30}
                    height={13}
                    x={at(linkName).x}
                    y={at(linkName).y}
                    onClick={onLink}
                />
            )}
        </>
    );

    if (isHandheld) {
        // the same fields, buttons and rules as the panel below, as rows and finger-sized buttons; the labels are the panel's own
        const labelOf = (name: string, fallback: string) => {
            const y = at(name).y;
            const label = fields.children.find(
                (node) => node.tag === 'text' && !node.attrs.name && nativeNumber(node, 'y') === y && nativeNumber(node, 'x') === 0
            );

            return label ? text(label) : fallback;
        };
        const viewLabel = caption('view_caution_count_txt');
        const view = (count: number, kind: UserRecordKind) =>
            data && count > 0 ? { label: viewLabel, onClick: () => onOpenRecords(kind, data.userName) } : undefined;
        const facts: HandheldModFact[] = data
            ? [
                  { label: labelOf('name_txt', 'Name'), value: data.userName },
                  { label: labelOf('cfh_count_txt', 'CFHs'), value: `${data.cfhCount}` },
                  { label: labelOf('abusive_cfh_count_txt', 'Abusive CFHs'), value: `${data.abusiveCfhCount}` },
                  {
                      label: labelOf('caution_count_txt', 'Cautions'),
                      value: `${data.cautionCount}`,
                      action: view(data.cautionCount, USER_RECORD_KIND.cautions)
                  },
                  { label: labelOf('ban_count_txt', 'Bans'), value: `${data.banCount}`, action: view(data.banCount, USER_RECORD_KIND.bans) },
                  { label: labelOf('last_sanction_time_txt', 'Last sanction'), value: data.lastSanctionTime || '-', tone: sanctionColor ? 'alert' : undefined },
                  {
                      label: labelOf('trading_lock_count_txt', 'Trade locks'),
                      value: `${data.tradingLockCount}`,
                      action: view(data.tradingLockCount, USER_RECORD_KIND.tradeLocks)
                  },
                  { label: labelOf('trading_lock_expiry_txt', 'Lock Expires'), value: data.tradingExpiryDate || caption('trading_lock_expiry_txt') },
                  { label: labelOf('last_login_txt', 'Last Login'), value: formatTime(data.minutesSinceLastLogin * 60) },
                  {
                      label: labelOf('online_txt', 'Online'),
                      value: roomUser ? localizeWithFallback('octane.mod_tools.yes_in_room', 'Yes (in room)') : data.online ? 'Yes' : 'No'
                  },
                  { label: labelOf('last_purchase_txt', 'Purchase'), value: data.lastPurchaseDate || 'No purchases' },
                  { label: localizeWithFallback('octane.handheld.mod_tools.email', 'Email'), value: data.primaryEmailAddress || 'No email found' },
                  {
                      label: labelOf('id_bans_txt', 'Banned Accs.'),
                      value: `${data.identityRelatedBanCount}`,
                      action: view(data.identityRelatedBanCount, USER_RECORD_KIND.bannedAccounts)
                  },
                  { label: labelOf('registered_txt', 'Registered'), value: formatTime(data.registrationAgeInMinutes * 60) },
                  { label: localizeWithFallback('octane.handheld.mod_tools.classification', 'Class'), value: data.userClassification || '-' }
              ]
            : [];
        const label = (name: string) => text(findNativeNode(buttons, name));

        return (
            <HandheldModUserInfoPanel
                actions={
                    data
                        ? [
                              { id: 'chatlog', label: label('chatlog_but'), enabled: settings.chatlogsPermission, onClick: onOpenChatlog },
                              { id: 'message', label: label('message_but'), enabled: canMessage, onClick: () => onOpenSendMessage(data.userName) },
                              {
                                  id: 'modaction',
                                  label: label('modaction_but'),
                                  enabled: canModAction,
                                  tone: 'danger',
                                  onClick: () => onOpenModAction(data.userName)
                              },
                              { id: 'roomvisits', label: label('roomvisits_but'), enabled: true, onClick: onOpenRoomVisits },
                              {
                                  id: 'habboinfo',
                                  label: label('habboinfotool_but'),
                                  enabled: !!habboInfoToolUrl || canOpenHousekeepingUser,
                                  onClick: openHabboInfo
                              },
                              { id: 'refresh', label: localizeWithFallback('modtools.native.refresh', 'Refresh'), enabled: true, onClick: refresh }
                          ]
                        : []
                }
                facts={facts}
                loadingText={nativeCaption(findNativeNode(frame, 'loading_txt'))}
                name={data?.userName ?? null}
                pageTitle={handheldPageTitle}
                present={!!roomUser}
            />
        );
    }

    return (
        <NativeTextTree>
            <Native0Border {...box} x={0} y={0}>
                {!data && <Native0Text background={0xffffff} bold text={nativeCaption(findNativeNode(frame, 'loading_txt'))} width={70} x={120} y={45} />}
                {data && (
                    <div
                        style={{ position: 'absolute', left: fieldsAt.x, top: fieldsAt.y, width: fieldsAt.width, height: fieldsAt.height, overflow: 'hidden' }}
                    >
                        {[0, 26, 52, 78, 104, 130, 156, 182].map((top) => (
                            <div key={top} style={{ position: 'absolute', left: 0, top, width: 187, height: 13, backgroundColor: `#${SHADE.toString(16)}` }} />
                        ))}
                        {fields.children
                            .filter((node) => node.tag === 'text' && !node.attrs.name)
                            .map((node, index) => (
                                // biome-ignore lint/suspicious/noArrayIndexKey: the labels are the unnamed text nodes of the fixed window layout, in its order
                                <Native0Text key={index} text={text(node)} width={rectOf(node).width} x={rectOf(node).x} y={rectOf(node).y} />
                            ))}
                        <Native0Text text={data.userName} width={at('name_txt').width} x={at('name_txt').x} y={at('name_txt').y} />
                        <Native0Text
                            text={formatTime(data.registrationAgeInMinutes * 60)}
                            width={at('registered_txt').width}
                            x={at('registered_txt').x}
                            y={at('registered_txt').y}
                        />
                        {countRow('cfh_count_txt', data.cfhCount)}
                        {countRow('abusive_cfh_count_txt', data.abusiveCfhCount)}
                        {countRow(
                            'caution_count_txt',
                            data.cautionCount,
                            'view_caution_count_txt',
                            () => onOpenRecords(USER_RECORD_KIND.cautions, data.userName),
                            0xffffff
                        )}
                        {countRow('ban_count_txt', data.banCount, 'view_ban_count_txt', () => onOpenRecords(USER_RECORD_KIND.bans, data.userName))}
                        <Native0Text
                            color={sanctionColor}
                            text={data.lastSanctionTime}
                            width={at('last_sanction_time_txt').width}
                            x={at('last_sanction_time_txt').x}
                            y={at('last_sanction_time_txt').y}
                        />
                        {countRow('trading_lock_count_txt', data.tradingLockCount, 'view_trading_lock_count_txt', () =>
                            onOpenRecords(USER_RECORD_KIND.tradeLocks, data.userName)
                        )}
                        <Native0Text
                            text={data.tradingExpiryDate || caption('trading_lock_expiry_txt')}
                            width={at('trading_lock_expiry_txt').width}
                            x={at('trading_lock_expiry_txt').x}
                            y={at('trading_lock_expiry_txt').y}
                        />
                        <Native0Text
                            text={formatTime(data.minutesSinceLastLogin * 60)}
                            width={at('last_login_txt').width}
                            x={at('last_login_txt').x}
                            y={at('last_login_txt').y}
                        />
                        <Native0Text
                            text={roomUser ? localizeWithFallback('octane.mod_tools.yes_in_room', 'Yes (in room)') : data.online ? 'Yes' : 'No'}
                            width={at('online_txt').width + 30}
                            x={at('online_txt').x}
                            y={at('online_txt').y}
                        />
                        <Native0Text
                            text={data.lastPurchaseDate || 'No purchases'}
                            width={at('last_purchase_txt').width}
                            x={at('last_purchase_txt').x}
                            y={at('last_purchase_txt').y}
                        />
                        <Native0Text
                            text={data.primaryEmailAddress || 'No email found'}
                            width={at('email_address_txt').width}
                            x={at('email_address_txt').x}
                            y={at('email_address_txt').y}
                        />
                        {countRow('id_bans_txt', data.identityRelatedBanCount, 'view_id_bans_txt', () =>
                            onOpenRecords(USER_RECORD_KIND.bannedAccounts, data.userName)
                        )}
                        <Native0Text
                            text={data.userClassification || '-'}
                            width={at('user_class_txt').width}
                            x={at('user_class_txt').x}
                            y={at('user_class_txt').y}
                        />
                        <div
                            style={{
                                position: 'absolute',
                                left: rectOf(buttons).x,
                                top: rectOf(buttons).y,
                                width: buttonWidth,
                                height: rectOf(buttons).height
                            }}
                        >
                            <Native0Button
                                enabled={settings.chatlogsPermission}
                                height={21}
                                label={text(findNativeNode(buttons, 'chatlog_but'))}
                                width={buttonWidth}
                                x={button('chatlog_but').x}
                                y={button('chatlog_but').y}
                                onLabelWidth={grows ? measure('chatlog_but') : undefined}
                                onClick={onOpenChatlog}
                            />
                            <Native0Button
                                enabled={canMessage}
                                height={21}
                                label={text(findNativeNode(buttons, 'message_but'))}
                                width={buttonWidth}
                                x={button('message_but').x}
                                y={button('message_but').y}
                                onLabelWidth={grows ? measure('message_but') : undefined}
                                onClick={() => onOpenSendMessage(data.userName)}
                            />
                            <Native0Button
                                height={21}
                                label={text(findNativeNode(buttons, 'roomvisits_but'))}
                                width={buttonWidth}
                                x={button('roomvisits_but').x}
                                y={button('roomvisits_but').y}
                                onLabelWidth={grows ? measure('roomvisits_but') : undefined}
                                onClick={onOpenRoomVisits}
                            />
                            <Native0Button
                                enabled={!!habboInfoToolUrl || canOpenHousekeepingUser}
                                height={21}
                                label={text(findNativeNode(buttons, 'habboinfotool_but'))}
                                width={buttonWidth}
                                x={button('habboinfotool_but').x}
                                y={button('habboinfotool_but').y}
                                onLabelWidth={grows ? measure('habboinfotool_but') : undefined}
                                onClick={openHabboInfo}
                            />
                            <Native0Button
                                enabled={canModAction}
                                height={21}
                                label={text(findNativeNode(buttons, 'modaction_but'))}
                                width={buttonWidth}
                                x={button('modaction_but').x}
                                y={button('modaction_but').y}
                                onLabelWidth={grows ? measure('modaction_but') : undefined}
                                onClick={() => onOpenModAction(data.userName)}
                            />
                            <Native0Button
                                height={21}
                                label={localizeWithFallback('modtools.native.refresh', 'Refresh')}
                                width={buttonWidth}
                                x={button('modaction_but').x}
                                y={button('modaction_but').y + 22}
                                onLabelWidth={grows ? measure('refresh') : undefined}
                                onClick={refresh}
                            />
                        </div>
                    </div>
                )}
            </Native0Border>
        </NativeTextTree>
    );
};
