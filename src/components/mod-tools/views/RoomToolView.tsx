import {
    CreateLinkEvent,
    GetConfiguration,
    GetModeratorRoomInfoMessageComposer,
    ModerateRoomMessageComposer,
    ModeratorActionMessageComposer,
    type ModeratorInitData,
    ModeratorRoomInfoEvent,
    type RoomModerationData
} from '@octane/renderer';
import { type FC, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
    isBlankModMessage,
    isHousekeepingEnabled,
    localizeWithFallback,
    MOD_TOOL_MESSAGE_MAX_LENGTH,
    OpenUrl,
    SendMessageComposer,
    TryVisitRoom
} from '../../../api';
import roomToolXml from '../../../assets/mod-tools/xml/roomtool_frame.xml?raw';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { showModAlert, useHasPermission, useMessageEvent, useModWindowTrackerStore } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { HandheldModRoomToolView } from '../handheld/HandheldModRoomToolView';
import { findNativeNode, type NativeNode, nativeCaption, nativeNumber, parseNativeLayout } from '../native/NativeLayout';
import { Native0Border, Native0Button, Native0Checkbox, Native0Dropmenu, Native0Frame, Native0Input, Native0Text } from '../native/NativeWindow0';
import { NativeWindowShell } from '../native/NativeWindowShell';

const rectOf = (node: NativeNode) => ({
    x: nativeNumber(node, 'x'),
    y: nativeNumber(node, 'y'),
    width: nativeNumber(node, 'width'),
    height: nativeNumber(node, 'height')
});
const SPACING = 5;

export interface RoomToolProps {
    roomId: number;
    /** Screen position the window tracker chose (right of the start panel). */
    x: number;
    y: number;
    settings: ModeratorInitData;
    /** The room the moderator is in right now (0 outside a room). */
    currentRoomId: number;
    onOpenUserInfo: (userId: number) => void;
    onOpenChatlog: (roomId: number) => void;
    onClose: () => void;
}

// Classic v75 RoomToolCtrl (RQ): the window is built from roomtool_frame and GetModeratorRoomInfo(flat) goes out when it opens; the XML placeholders show until
// the answer for this flat arrives. The caution / message buttons act on the room alert permission and only for the room the moderator is in. The event box,
// which this hotel never fills with an event, carries the room id and a refresh link kept from the earlier room tool.
/** A one-line Volter text field: 10px line plus the 2px gutter above and below. */
const TAGS_LABEL_HEIGHT = 14;
const INFO_LABEL_X = 5;
/** Room between a label of the info box and its value. */
const INFO_VALUE_GAP = 2;
/** Left edge of the Enter room / Chatlog / Edit in HK buttons: the owner name stops there. */
const INFO_BUTTON_WIDTH = 70;
const FOOTER_BUTTON_WIDTH = 97;
/** A button label needs this much more than its own width: centred with 5px on both sides. */
const BUTTON_LABEL_ROOM = 10;
/** The longest value of the info box (a user count, yes or no). */
const INFO_VALUE_WIDTH = 24;
/** The room kept for the owner's name before the buttons; a longer name is cut. */
const OWNER_NAME_ROOM = 52;
const FOOTER_GAP = 10;
/** The window's client clips the 230 px boxes 12 px in from the frame's own width. */
const CLIENT_CLIP = 12;
const INFO_LABEL_ROWS = [
    { key: 'octane.mod_tools.users_in_room', fallback: 'Users in room:', measure: 'users_label' },
    { key: 'octane.mod_tools.owner_in_room', fallback: 'Owner in room:', measure: 'owner_in_label' },
    { key: 'octane.mod_tools.has_event', fallback: 'Has event:', measure: 'event_label' }
];

export const RoomToolView: FC<RoomToolProps> = ({ roomId, x, y, settings, currentRoomId, onOpenUserInfo, onOpenChatlog, onClose }) => {
    const root = useMemo(() => parseNativeLayout(roomToolXml), []);
    const at = (name: string) => rectOf(findNativeNode(root, name));
    const placeholder = nativeCaption(findNativeNode(root, 'message_input'));
    const refresh = () => SendMessageComposer(new GetModeratorRoomInfoMessageComposer(roomId));
    const menuCaption = nativeCaption(findNativeNode(root, 'msgTemplatesSelect'));
    const act = findNativeNode(root, 'act_cont');
    const [data, setData] = useState<RoomModerationData>(null);
    const [nameHeight, setNameHeight] = useState(0);
    const [descHeight, setDescHeight] = useState(0);
    const [tagsHeight, setTagsHeight] = useState(0);
    // drawn widths of the texts the layout makes room for (labels, button labels, the event row)
    const [widths, setWidths] = useState<Record<string, number>>({});
    const measure = (key: string) => (width: number) => setWidths((current) => (current[key] === width ? current : { ...current, [key]: width }));
    const widthOf = (...keys: string[]) => Math.max(0, ...keys.map((key) => widths[key] ?? 0));
    const [message, setMessage] = useState(placeholder);
    const [isPlaceholder, setIsPlaceholder] = useState(true);
    const [inputActive, setInputActive] = useState(false);
    const [selectedTemplate, setSelectedTemplate] = useState(-1);
    const [kick, setKick] = useState(false);
    const [lock, setLock] = useState(false);
    const [changeName, setChangeName] = useState(false);

    const resizeWindow = useModWindowTrackerStore((state) => state.resize);
    const isHandheld = useIsHandheld();
    const requestedRef = useRef(false);
    // "Edit in HK" is the classic link to the hotel's external room admin. Without a `roomadmin.url`
    // the button used to do nothing at all, silently; the in-client housekeeping room page is the
    // same destination, so it takes over, under the gate HousekeepingView applies to
    // `housekeeping/room/<id>`: the master switch, acc_housekeeping and the rooms area.
    // The two permission hooks are read separately: && would skip the second call on some renders.
    const holdsHousekeeping = useHasPermission('acc_housekeeping');
    const holdsHousekeepingRooms = useHasPermission('acc_hk_rooms');
    const canOpenHousekeepingRoom = holdsHousekeeping && holdsHousekeepingRooms && isHousekeepingEnabled();
    const roomAdminUrl = GetConfiguration().getValue<string>('roomadmin.url', '');
    const openRoomAdmin = (flatId: number) => {
        if (roomAdminUrl) {
            OpenUrl(`${roomAdminUrl}${flatId}`);
            return;
        }

        CreateLinkEvent(`housekeeping/room/${flatId}`);
    };

    useEffect(() => {
        // one request per opened window (a development double effect run must not send it twice)
        if (requestedRef.current) return;

        requestedRef.current = true;
        SendMessageComposer(new GetModeratorRoomInfoMessageComposer(roomId));
    }, [roomId]);

    useMessageEvent<ModeratorRoomInfoEvent>(ModeratorRoomInfoEvent, (event) => {
        const parser = event.getParser();

        if (parser?.data?.flatId === roomId) setData(parser.data);
    });

    const roomCont = at('room_cont');
    const roomData = at('room_data');
    const info = at('info_cont');
    const eventCont = at('event_cont');
    const actCont = at('act_cont');
    const menu = at('msgTemplatesSelect');
    const input = at('message_input');
    const footer = at('footer_cont');
    const exists = !!data && data.room.exists;
    // AIR's fixed geometry fits its English texts; translated labels ran into their values and past the buttons' edges. The values follow their labels,
    // buttons are as wide as their label needs, and the window grows by what that takes (`extra`, 0 for texts AIR's sizes already fit).
    const ownerValueX = Math.max(info.width - 145, INFO_LABEL_X + widthOf('owner_label') + INFO_VALUE_GAP);
    const infoValueX = Math.max(info.width - 130, INFO_LABEL_X + widthOf('users_label', 'owner_in_label', 'event_label') + INFO_VALUE_GAP);
    const infoButtonWidth = Math.max(INFO_BUTTON_WIDTH, widthOf('enter_but', 'chatlog_but', 'edit_but') + BUTTON_LABEL_ROOM);
    const infoButtonLeft = Math.max(infoValueX + INFO_VALUE_WIDTH, ownerValueX + OWNER_NAME_ROOM) + INFO_VALUE_GAP;
    const footerButtonWidth = Math.max(FOOTER_BUTTON_WIDTH, widthOf('caution_but', 'message_but') + BUTTON_LABEL_ROOM);
    const clientWidth = nativeNumber(root, 'width') - CLIENT_CLIP;
    const extra = Math.max(
        0,
        infoButtonLeft + infoButtonWidth + INFO_VALUE_GAP * 2 + 1 - info.width,
        2 * footerButtonWidth + FOOTER_GAP - clientWidth,
        widthOf('room_id') + widthOf('refresh') + FOOTER_GAP - clientWidth
    );
    const frameWidth = nativeNumber(root, 'width') + extra;
    const boxWidth = info.width + extra;
    const infoButtonX = boxWidth - INFO_VALUE_GAP * 2 - 1 - infoButtonWidth;
    const refreshX = widthOf('refresh') > 0 ? Math.min(170 + extra, clientWidth + extra - eventCont.x - widthOf('refresh') - 4) : 170;
    const yes = localizeWithFallback('generic.yes', 'Yes');
    const no = localizeWithFallback('generic.no', 'No');
    // A room without tags comes with one empty tag: only real tags show the tags row.
    const tags = (data?.room?.tags ?? []).filter((tag) => tag.trim().length > 0);
    const hasDesc = !!data?.room?.desc?.trim();
    // _r13a7bd05aa7cbe: name, description and tags stack with no spacing; the border is the stack plus the room_data margin twice. Without a room
    // (data.room.exists false) the room box and the spacing after the info box (event_spacing) are removed from the list.
    // The tags row is as tall as its "Tags:" label (one line) or its wrapped tags, whichever is taller.
    const stackHeight = nameHeight + (hasDesc ? descHeight : 0) + (tags.length > 0 ? Math.max(TAGS_LABEL_HEIGHT, tagsHeight) : 0);
    const roomContHeight = data ? (exists ? stackHeight + 2 * roomData.y : 0) : roomCont.height;
    const items: { key: string; height: number }[] = [
        ...(data && !exists ? [] : [{ key: 'room', height: roomContHeight }]),
        { key: 'space1', height: SPACING },
        { key: 'info', height: info.height },
        ...(data && !exists ? [] : [{ key: 'space2', height: SPACING }]),
        { key: 'event', height: eventCont.height },
        { key: 'space3', height: SPACING },
        { key: 'act', height: actCont.height },
        { key: 'space4', height: SPACING },
        { key: 'menu', height: menu.height },
        { key: 'space5', height: SPACING },
        { key: 'input', height: input.height },
        { key: 'space6', height: SPACING },
        { key: 'space7', height: SPACING },
        { key: 'footer', height: footer.height }
    ];
    const row: Record<string, number> = {};
    let cursor = 0;

    for (const item of items) {
        row[item.key] = cursor;
        cursor += item.height;
    }

    const frameHeight = cursor + 32;

    // the tracker places the windows opened from this one by its current frame
    useEffect(() => resizeWindow('roomTool', `${roomId}`, frameWidth, frameHeight), [resizeWindow, roomId, frameWidth, frameHeight]);
    // The answer for this flat, the moderator being in that very room and the room alert permission: the classic tool only wires its send buttons when the answer arrives (RQ.populate attaches
    // the click listeners) and enables them by exactly this rule (RQ._r8595b44a050a80, launcher.pretty.js:281598-281636). Until then the window shows its XML (enabled looking) buttons, which
    // do nothing; the action carries no room id, so it always lands on the room the moderator is in.
    const eligible = !!data && data.flatId === currentRoomId && !!settings?.roomAlertPermission;
    const canAct = data ? eligible : true;
    // the room the sends are for right now (0: none), refreshed with every commit so a callback captured earlier still sees the present state when it runs
    const sendFlatRef = useRef(0);

    useLayoutEffect(() => {
        sendFlatRef.current = eligible ? data.flatId : 0;
    }, [eligible, data]);

    const templates = settings.roomMessageTemplates ?? [];

    // the window is disposed by its first send: a second click before it is gone must not send again
    const sentRef = useRef(false);

    const send = (caution: boolean) => {
        const flatId = sendFlatRef.current;

        if (sentRef.current || flatId === 0) return;

        if (isPlaceholder || isBlankModMessage(message)) {
            showModAlert(localizeWithFallback('octane.mod_tools.you_must_input_a_message_to', 'You must input a message to the user'));

            return;
        }

        const type = kick
            ? caution
                ? ModeratorActionMessageComposer.ACTION_KICK
                : ModeratorActionMessageComposer.ACTION_MESSAGE_AND_SOFT_KICK
            : caution
              ? ModeratorActionMessageComposer.ACTION_ALERT
              : ModeratorActionMessageComposer.ACTION_MESSAGE;

        sentRef.current = true;
        SendMessageComposer(new ModeratorActionMessageComposer(type, message, ''));

        if (lock || changeName || kick) SendMessageComposer(new ModerateRoomMessageComposer(flatId, lock ? 1 : 0, changeName ? 1 : 0, kick ? 1 : 0));

        onClose();
    };

    // phone: the same room, checks, message and sends as a page of the mod tools sheet
    if (isHandheld) {
        const focusMessage = () => {
            if (isPlaceholder) {
                setMessage('');
                setIsPlaceholder(false);
            }

            setInputActive(true);
        };

        return (
            <HandheldModRoomToolView
                canAct={!!data && eligible}
                chatlogEnabled={settings.chatlogsPermission}
                checks={[
                    {
                        id: 'kick',
                        label: nativeCaption(act.children[3]),
                        checked: kick,
                        enabled: settings.roomKickPermission,
                        onToggle: () => setKick((value) => !value)
                    },
                    { id: 'lock', label: nativeCaption(act.children[4]), checked: lock, enabled: true, onToggle: () => setLock((value) => !value) },
                    { id: 'name', label: nativeCaption(act.children[5]), checked: changeName, enabled: true, onToggle: () => setChangeName((value) => !value) }
                ]}
                editEnabled={!!roomAdminUrl || canOpenHousekeepingRoom}
                message={isPlaceholder ? '' : message}
                placeholder={placeholder}
                room={
                    data
                        ? {
                              exists,
                              name: data.room.name,
                              desc: hasDesc ? data.room.desc : '',
                              tags,
                              ownerName: data.ownerName,
                              userCount: data.userCount,
                              ownerInRoom: data.ownerInRoom
                          }
                        : null
                }
                roomId={roomId}
                selectedTemplate={selectedTemplate}
                templateCaption={menuCaption}
                templates={templates}
                title={nativeCaption(root)}
                onCaution={() => send(true)}
                onChatlog={() => data && onOpenChatlog(data.flatId)}
                onClose={onClose}
                onEdit={() => data && openRoomAdmin(data.flatId)}
                onEnter={() => data && TryVisitRoom(data.flatId)}
                onMessage={setMessage}
                onMessageFocus={focusMessage}
                onOwner={() => data && onOpenUserInfo(data.ownerId)}
                onRefresh={refresh}
                onSendMessage={() => send(false)}
                onTemplate={(index) => {
                    setSelectedTemplate(index);
                    setMessage(templates[index]);
                    setIsPlaceholder(false);
                    setInputActive(true);
                }}
            />
        );
    }

    return (
        <NativeTextTree>
            <NativeWindowShell type="roomTool" windowKey={`${roomId}`} x={x} y={y}>
                <Native0Frame caption={nativeCaption(root)} height={frameHeight} width={frameWidth} onClose={onClose}>
                    {/* the boxes (230 wide) are wider than the client area and the window clips them at the client's right edge (the dark right border does not show) */}
                    <div style={{ position: 'absolute', left: 0, top: 0, width: frameWidth - CLIENT_CLIP, height: 2000, overflow: 'hidden' }}>
                        {(!data || exists) && (
                            <Native0Border {...roomCont} height={roomContHeight} width={boxWidth} y={row.room}>
                                {data && exists && (
                                    <div style={{ position: 'absolute', left: roomData.x, top: roomData.y, width: roomData.width, height: stackHeight }}>
                                        <Native0Text bold text={data.room.name} wrap width={220} x={0} y={0} onSize={(size) => setNameHeight(size.height)} />
                                        {hasDesc && (
                                            <Native0Text
                                                color={0x808080}
                                                text={data.room.desc}
                                                wrap
                                                width={220}
                                                x={0}
                                                y={nameHeight}
                                                onSize={(size) => setDescHeight(size.height)}
                                            />
                                        )}
                                        {tags.length > 0 && (
                                            <div style={{ position: 'absolute', left: 0, top: nameHeight + (hasDesc ? descHeight : 0) }}>
                                                <Native0Text bold text={localizeWithFallback('octane.mod_tools.tags', 'Tags:')} width={40} x={0} y={0} />
                                                <Native0Text
                                                    bold
                                                    text={tags.join(', ')}
                                                    wrap
                                                    width={178}
                                                    x={39}
                                                    y={0}
                                                    onSize={(size) => setTagsHeight(size.height)}
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}
                            </Native0Border>
                        )}
                        <Native0Border {...info} width={boxWidth} y={row.info}>
                            <Native0Text
                                bold
                                text={localizeWithFallback('octane.mod_tools.room_owner', 'Room owner:')}
                                width={80}
                                x={INFO_LABEL_X}
                                y={2}
                                onSize={(size) => measure('owner_label')(size.width)}
                            />
                            {INFO_LABEL_ROWS.map((label, index) => (
                                <Native0Text
                                    key={label.key}
                                    bold
                                    text={localizeWithFallback(label.key, label.fallback)}
                                    width={90}
                                    x={INFO_LABEL_X}
                                    y={15 + index * 13}
                                    onSize={(size) => measure(label.measure)(size.width)}
                                />
                            ))}
                            <Native0Text
                                clip
                                text={data ? data.ownerName : 'sulka'}
                                underline
                                width={Math.max(0, infoButtonX - INFO_VALUE_GAP - ownerValueX)}
                                x={ownerValueX}
                                y={2}
                                onClick={data ? () => onOpenUserInfo(data.ownerId) : undefined}
                            />
                            <Native0Text text={data ? `${data.userCount}` : '18'} width={40} x={infoValueX} y={15} />
                            <Native0Text text={data ? (data.ownerInRoom ? yes : no) : yes} width={40} x={infoValueX} y={28} />
                            <Native0Text text={no} width={40} x={infoValueX} y={41} />
                            <Native0Button
                                height={21}
                                label={localizeWithFallback('octane.mod_tools.enter_room', 'Enter room')}
                                width={infoButtonWidth}
                                x={infoButtonX}
                                onLabelWidth={measure('enter_but')}
                                y={4}
                                onClick={() => data && TryVisitRoom(data.flatId)}
                            />
                            <Native0Button
                                enabled={settings.chatlogsPermission}
                                height={21}
                                label={localizeWithFallback('octane.mod_tools.chatlog', 'Chatlog')}
                                width={infoButtonWidth}
                                x={infoButtonX}
                                onLabelWidth={measure('chatlog_but')}
                                y={26}
                                onClick={() => data && onOpenChatlog(data.flatId)}
                            />
                            <Native0Button
                                enabled={!!roomAdminUrl || canOpenHousekeepingRoom}
                                height={21}
                                label={localizeWithFallback('octane.mod_tools.edit_in_hk', 'Edit in HK')}
                                width={infoButtonWidth}
                                x={infoButtonX}
                                onLabelWidth={measure('edit_but')}
                                y={48}
                                onClick={() => data && openRoomAdmin(data.flatId)}
                            />
                        </Native0Border>
                        <Native0Border {...eventCont} width={boxWidth} y={row.event}>
                            <Native0Text
                                color={0x808080}
                                text={localizeWithFallback('modtools.native.roomid', `Room id: ${roomId}`, ['id'], [`${roomId}`])}
                                width={150}
                                x={5}
                                y={1}
                                onSize={(size) => measure('room_id')(5 + size.width)}
                            />
                            <Native0Text
                                bold
                                text={localizeWithFallback('modtools.native.refresh', 'Refresh')}
                                underline
                                width={60}
                                x={refreshX}
                                y={1}
                                onClick={refresh}
                                onSize={(size) => measure('refresh')(size.width)}
                            />
                        </Native0Border>
                        <Native0Border {...actCont} width={boxWidth} y={row.act}>
                            <Native0Checkbox checked={kick} enabled={settings.roomKickPermission} x={5} y={5} onToggle={() => setKick((value) => !value)} />
                            <Native0Checkbox checked={lock} x={5} y={30} onToggle={() => setLock((value) => !value)} />
                            <Native0Checkbox checked={changeName} x={5} y={54} onToggle={() => setChangeName((value) => !value)} />
                            <Native0Text text={nativeCaption(act.children[3])} wrap width={199 + extra} x={24} y={5} />
                            <Native0Text text={nativeCaption(act.children[4])} width={199 + extra} x={24} y={31} />
                            <Native0Text text={nativeCaption(act.children[5])} wrap width={199 + extra} x={24} y={48} />
                        </Native0Border>
                        <Native0Input
                            active={inputActive}
                            height={input.height}
                            maxLength={MOD_TOOL_MESSAGE_MAX_LENGTH}
                            value={message}
                            width={input.width + extra}
                            x={0}
                            y={row.input}
                            onChange={(value) => setMessage(value)}
                            onFocus={() => {
                                // _r2dd96fef5d4368: the first focus clears the placeholder text
                                if (isPlaceholder) {
                                    setMessage('');
                                    setIsPlaceholder(false);
                                }

                                setInputActive(true);
                            }}
                        />
                        <div style={{ position: 'absolute', left: 0, top: row.footer }}>
                            <Native0Button
                                enabled={canAct}
                                height={21}
                                label={localizeWithFallback('octane.mod_tools.send_caution', 'Send Caution')}
                                width={footerButtonWidth}
                                x={0}
                                onLabelWidth={measure('caution_but')}
                                y={0}
                                onClick={() => send(true)}
                            />
                            <Native0Button
                                enabled={canAct}
                                height={21}
                                label={localizeWithFallback('octane.mod_tools.send_message', 'Send message')}
                                width={footerButtonWidth}
                                x={clientWidth + extra - footerButtonWidth}
                                onLabelWidth={measure('message_but')}
                                y={0}
                                onClick={() => send(false)}
                            />
                        </div>
                        <Native0Dropmenu
                            caption={selectedTemplate >= 0 ? templates[selectedTemplate] : menuCaption}
                            height={menu.height}
                            items={templates}
                            width={menu.width + extra}
                            x={0}
                            y={row.menu}
                            onSelect={(index) => {
                                // _rd853b7a3367fa7: choosing a template puts its text in the message field
                                setSelectedTemplate(index);
                                setMessage(templates[index]);
                                setIsPlaceholder(false);
                                setInputActive(true);
                            }}
                        />
                    </div>
                </Native0Frame>
            </NativeWindowShell>
        </NativeTextTree>
    );
};
