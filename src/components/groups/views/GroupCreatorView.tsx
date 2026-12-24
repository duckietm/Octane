import {
    FlatCreatedEvent,
    GroupBadgePartsComposer,
    GroupBuyComposer,
    GroupBuyDataComposer,
    GroupBuyDataEvent,
    GroupPurchasedEvent,
    GuildEditFailedMessageEvent,
    PurchaseErrorMessageEvent
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useRef, useState } from 'react';
import { CreateLinkEvent, GroupBadgePart, HasHabboClub, type IGroupData, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../api';
import creditIcon from '../../../assets/images/groups/native/gcreate_icon_credit.png';
import vipIcon from '../../../assets/images/groups/native/icon-vip-square.png';
import { useMessageEvent, useNotificationActions } from '../../../hooks';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';
import { GroupManagementWindow } from './GroupManagementWindow';
import { flatText, GroupBox, GroupButton, GroupText } from './GroupNativeLayout';
import { HandheldGroupManagementView } from './handheld/HandheldGroupManagementView';
import { GroupTabBadgeView } from './tabs/GroupTabBadgeView';
import { GroupTabColorsView } from './tabs/GroupTabColorsView';
import { GroupTabCreatorConfirmationView } from './tabs/GroupTabCreatorConfirmationView';
import { type GroupHomeRoom, GroupTabIdentityView } from './tabs/GroupTabIdentityView';

interface GroupCreatorViewProps {
    onClose: () => void;
}

// Without an answer from the server the buy button unlocks again after this long.
const BUY_ANSWER_TIMEOUT_MS = 5000;

export const GroupCreatorView: FC<GroupCreatorViewProps> = (props) => {
    const { onClose = null } = props;
    const [currentTab, setCurrentTab] = useState<number>(1);
    const [closeAction, setCloseAction] = useState<{ action: () => boolean }>(null);
    const [groupData, setGroupData] = useState<IGroupData>(null);
    const [availableRooms, setAvailableRooms] = useState<GroupHomeRoom[]>(null);
    const [createdRoomId, setCreatedRoomId] = useState<number>(0);
    const [purchaseCost, setPurchaseCost] = useState<number>(0);
    const hasClub = HasHabboClub();
    const { simpleAlert = null } = useNotificationActions();
    const buyPendingRef = useRef(false);
    const buyTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);
    const isHandheld = useIsHandheld();

    const releaseBuy = useCallback(() => {
        buyPendingRef.current = false;

        if (buyTimeoutRef.current === null) return;

        clearTimeout(buyTimeoutRef.current);
        buyTimeoutRef.current = null;
    }, []);

    const onCloseClose = () => {
        setCloseAction(null);
        setGroupData(null);

        if (onClose) onClose();
    };

    const buyGroup = () => {
        if (!groupData || buyPendingRef.current) return;

        // The badge step does not let a badge without a base through; a list that still lacks one is never sent.
        const badge = GroupBadgePart.serialize(groupData.groupBadgeParts);

        // A badge without a base (or with no layers at all) is never sent: the server reads the first triple as the base.
        if (!badge) {
            simpleAlert(localizeWithFallback('group.edit.error.no.badge.base', 'Choose a base for the badge.'));

            return;
        }

        buyPendingRef.current = true;
        buyTimeoutRef.current = setTimeout(releaseBuy, BUY_ANSWER_TIMEOUT_MS);

        SendMessageComposer(
            new GroupBuyComposer(
                groupData.groupName,
                groupData.groupDescription,
                groupData.groupHomeroomId,
                groupData.groupColors[0],
                groupData.groupColors[1],
                badge
            )
        );
    };

    const previousStep = () => {
        if (currentTab === 1) {
            onCloseClose();

            return;
        }

        if (closeAction?.action && !closeAction.action()) return;

        setCurrentTab((value) => value - 1);
    };

    const nextStep = () => {
        if (closeAction?.action) {
            if (!closeAction.action()) return;
        }

        setCurrentTab((value) => (value === 4 ? value : value + 1));
    };

    useMessageEvent<GroupBuyDataEvent>(GroupBuyDataEvent, (event) => {
        const parser = event.getParser();

        const rooms: GroupHomeRoom[] = [];

        parser.availableRooms.forEach((name, id) => {
            rooms.push({ id, name, hasRights: parser.roomsWithRights?.has(id) ?? false });
        });

        setAvailableRooms(rooms);
        setPurchaseCost(parser.groupCost);

        // AIR opens the badge step on the server's default badge; a badge already being made is kept.
        const defaultBadgeParts = GroupBadgePart.fromBadgeSettings(parser.badgeParts ?? []);

        if (!defaultBadgeParts.length) return;

        setGroupData((prevValue) => {
            if (!prevValue || prevValue.groupBadgeParts?.length) return prevValue;

            return { ...prevValue, groupBadgeParts: defaultBadgeParts };
        });
    });

    useMessageEvent<FlatCreatedEvent>(FlatCreatedEvent, (event) => {
        const { roomId, roomName } = event.getParser();

        setAvailableRooms((rooms) => [{ id: roomId, name: roomName, hasRights: false }, ...(rooms ?? []).filter((room) => room.id !== roomId)]);
        setGroupData((prevValue) => (prevValue ? { ...prevValue, groupHomeroomId: -1 } : prevValue));
        setCreatedRoomId(roomId);
    });

    // The purchase, a refusal of the group data or a failed payment each end the pending buy.
    useMessageEvent<GroupPurchasedEvent>(GroupPurchasedEvent, releaseBuy);
    useMessageEvent<GuildEditFailedMessageEvent>(GuildEditFailedMessageEvent, releaseBuy);
    useMessageEvent<PurchaseErrorMessageEvent>(PurchaseErrorMessageEvent, releaseBuy);

    useEffect(() => releaseBuy, [releaseBuy]);

    useEffect(() => {
        setCurrentTab(1);

        setGroupData({
            groupId: -1,
            groupName: '',
            groupDescription: '',
            groupHomeroomId: -1,
            groupState: 1,
            groupCanMembersDecorate: true,
            groupHasForum: false,
            groupColors: [],
            groupBadgeParts: []
        });

        SendMessageComposer(new GroupBuyDataComposer());
        SendMessageComposer(new GroupBadgePartsComposer());
    }, [setGroupData]);

    if (!groupData) return null;

    const stepView = (
        <>
            {currentTab === 1 && (
                <GroupTabIdentityView
                    availableRooms={availableRooms}
                    createdRoomId={createdRoomId}
                    groupData={groupData}
                    isCreator={true}
                    setCloseAction={setCloseAction}
                    setGroupData={setGroupData}
                />
            )}
            {currentTab === 2 && <GroupTabBadgeView groupData={groupData} setCloseAction={setCloseAction} setGroupData={setGroupData} />}
            {currentTab === 3 && <GroupTabColorsView groupData={groupData} setCloseAction={setCloseAction} setGroupData={setGroupData} />}
            {currentTab === 4 && <GroupTabCreatorConfirmationView groupData={groupData} purchaseCost={purchaseCost} setGroupData={setGroupData} />}
        </>
    );

    if (isHandheld)
        return (
            <HandheldGroupManagementView
                caption={LocalizeText(`group.create.stepcaption.${currentTab}`)}
                current={currentTab}
                description={LocalizeText(`group.create.stepdesc.${currentTab}`)}
                mode="create"
                purchaseCost={purchaseCost}
                onBack={previousStep}
                onBuy={buyGroup}
                onClose={onCloseClose}
                onGetVip={hasClub ? undefined : () => CreateLinkEvent('habboUI/open/hccenter')}
                onNext={nextStep}
            >
                {stepView}
            </HandheldGroupManagementView>
        );

    return (
        <GroupManagementWindow
            caption={LocalizeText(`group.create.stepcaption.${currentTab}`)}
            description={LocalizeText(`group.create.stepdesc.${currentTab}`)}
            headerImageStep={currentTab}
            step={currentTab}
            uniqueKey="group-creator"
            onClose={onCloseClose}
        >
            {stepView}
            <div className="octane-group-native__footer">
                <GroupText
                    className="is-link"
                    overrides={flatText(12, { underline: true })}
                    text={LocalizeText(currentTab === 1 ? 'generic.cancel' : 'group.create.previousstep')}
                    x={11}
                    y={430}
                    onClick={previousStep}
                />
                {currentTab === 4 && !hasClub && (
                    <GroupBox height={39} kind="red" width={248} x={126} y={364} onClick={() => CreateLinkEvent('habboUI/open/hccenter')}>
                        <img alt="" className="octane-group-native__vip-icon" draggable={false} src={vipIcon} />
                        <GroupText
                            background={0xcc0000}
                            overrides={flatText(12, { bold: true, color: 0xffffff })}
                            text={LocalizeText('group.create.confirm.viprequired')}
                            x={38}
                            y={4}
                        />
                        <GroupText
                            background={0xcc0000}
                            overrides={flatText(12, { color: 0xffffff })}
                            text={LocalizeText('group.create.confirm.getvip')}
                            x={38}
                            y={20}
                        />
                    </GroupBox>
                )}
                {currentTab === 4 && (
                    <GroupBox height={39} kind="yellow" width={248} x={126} y={410}>
                        <img alt="" className="octane-group-native__buy-icon" draggable={false} src={creditIcon} />
                        <GroupText
                            background={0xffc300}
                            height={34}
                            overrides={flatText(13)}
                            text={LocalizeText('group.create.confirm.buyinfo', ['amount'], [purchaseCost.toString()])}
                            width={131}
                            wrap
                            x={37}
                            y={3}
                        />
                        {/* AIR disables this without VIP; the server decides whether the hotel sells groups to a
                            non-VIP player, and its refusal is shown through GuildEditFailedMessageEvent. A dead grey
                            button only hides that a purchase could have gone through. */}
                        <GroupButton height={29} labelShift={2} label={LocalizeText('group.create.confirm.buy')} width={72} x={172} y={5} onClick={buyGroup} />
                    </GroupBox>
                )}
                {currentTab < 4 && <GroupButton height={29} label={LocalizeText('group.create.nextstep')} width={120} x={256} y={423} onClick={nextStep} />}
            </div>
        </GroupManagementWindow>
    );
};
