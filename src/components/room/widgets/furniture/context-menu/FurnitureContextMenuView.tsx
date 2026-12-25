import {
    ContextMenuEnum,
    CustomUserNotificationMessageEvent,
    GetSessionDataManager,
    RoomObjectCategory,
    WiredContextMenuClickComposer
} from '@octane/renderer';
import { type FC, useState } from 'react';
import { AvatarInfoUtilities, GetConfigurationRecord, GetGroupInformation, LocalizeText, SendMessageComposer } from '../../../../../api';
import { AVATAR_EDITOR_EFFECTS_TAB } from '../../../../../api/avatar/AvatarEditorEffects';
import { buildWiredContextMenuRows } from '../../../../../api/wired/WiredContextMenu';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import {
    EFFECTBOX_OPEN,
    GROUP_FURNITURE,
    MONSTERPLANT_SEED_CONFIRMATION,
    MYSTERYTROPHY_OPEN_DIALOG,
    PURCHASABLE_CLOTHING_CONFIRMATION,
    useFurnitureContextMenuWidget,
    useIsHandheld,
    useMessageEvent,
    useNotificationActions,
    useUserDataSnapshot
} from '../../../../../hooks';
import { useAvatarEffects } from '../../../../../hooks/avatar-effects/useAvatarEffects';
import { useWiredContextMenuStore } from '../../../../../hooks/rooms/widgets/wiredContextMenuStore';
import { ContextMenuHeaderView } from '../../context-menu/ContextMenuHeaderView';
import { ContextMenuListItemView } from '../../context-menu/ContextMenuListItemView';
import { ContextMenuView } from '../../context-menu/ContextMenuView';
import { WiredContextMenuView } from '../../context-menu/WiredContextMenuView';
import { FurnitureMysteryBoxOpenDialogView } from '../FurnitureMysteryBoxOpenDialogView';
import { FurnitureMysteryTrophyOpenDialogView } from '../FurnitureMysteryTrophyOpenDialogView';
import { EffectBoxConfirmView } from './EffectBoxConfirmView';
import { MonsterPlantSeedConfirmView } from './MonsterPlantSeedConfirmView';
import { PurchasableClothingConfirmView } from './PurchasableClothingConfirmView';
import { type RespectFailedKind, RespectFailedView } from './RespectFailedView';
import { type VipRequiredKind, VipRequiredView } from './VipRequiredView';

/** AIR `AvatarEffect.subType` of an effect that is a costume, which the costume hopper takes. */
const COSTUME_SUB_TYPE = 1;

export const FurnitureContextMenuView: FC = () => {
    const {
        closeConfirm = null,
        processAction = null,
        onClose = null,
        objectId = -1,
        mode = null,
        confirmMode = null,
        confirmingObjectId = -1,
        groupData = null,
        isGroupMember = false,
        objectOwnerId = -1
    } = useFurnitureContextMenuWidget();
    const { simpleAlert = null } = useNotificationActions();
    const { effects = [] } = useAvatarEffects();
    const { userId: sessionUserId } = useUserDataSnapshot();
    const [vipRequired, setVipRequired] = useState<VipRequiredKind>(null);
    const [respectFailed, setRespectFailed] = useState<RespectFailedKind>(null);
    const wiredFurniMenu = useWiredContextMenuStore((state) => state.furniMenu);
    const isGameMode = useWiredContextMenuStore((state) => state.gameMode);
    const isHandheld = useIsHandheld();

    useMessageEvent<CustomUserNotificationMessageEvent>(CustomUserNotificationMessageEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        // HOPPER_NO_COSTUME = 1; HOPPER_NO_HC = 2; GATE_NO_HC = 3; STARS_NOT_CANDIDATE = 4; STARS_NOT_ENOUGH_USERS = 5.

        switch (parser.count) {
            case 1: {
                const ownsCostume = effects.some((effect) => effect.subType === COSTUME_SUB_TYPE);
                const costumesPage = GetConfigurationRecord('catalog.links')['avatar.costumes'] || 'costumes|temp_effects|temporary_effects';

                simpleAlert(
                    LocalizeText('costumehopper.costumerequired.bodytext'),
                    null,
                    ownsCostume ? `avatar-editor/show/${AVATAR_EDITOR_EFFECTS_TAB}` : `catalog/open/${costumesPage}`,
                    LocalizeText('costumehopper.costumerequired.buy'),
                    LocalizeText('costumehopper.costumerequired.header'),
                    null
                );
                break;
            }
            // AIR opens its viprequired_xml window for both (FurnitureWidget open TYPE_VIPHOPPER / gate).
            case 2:
                setVipRequired('viphopper');
                break;
            case 3:
                setVipRequired('gate');
                break;
            // AIR CustomUserNotificationWidgetHandler: 4 and 5 are the talent show's refusals of a respect.
            case 4:
            case 5: {
                // The respect was counted as spent when it was sent; the server did not take it.
                const session = GetSessionDataManager() as { refundRespect?: () => void };

                if (typeof session?.refundRespect === 'function') session.refundRespect();

                setRespectFailed(parser.count === 4 ? 'stage' : 'audience');
                break;
            }
        }
    });

    const isOwner = sessionUserId === objectOwnerId;

    // AIR FurnitureContextMenuWidget: the WIRED menu of the selected furni replaces its context menu (a phone shows it in
    // the furni's drawer instead).
    const getWiredFurniMenuView = () => {
        if (!wiredFurniMenu || isGameMode || isHandheld) return null;

        const isWall = wiredFurniMenu.id < 0;
        const category = isWall ? RoomObjectCategory.WALL : RoomObjectCategory.FLOOR;
        const roomObjectId = Math.abs(wiredFurniMenu.id);
        // The furni's own menu was replaced, not hidden: it goes with the WIRED menu.
        const close = () => {
            useWiredContextMenuStore.getState().closeFurniMenu();

            if (objectId === roomObjectId && onClose) onClose();
        };

        return (
            <WiredContextMenuView
                anchorGap={isWall ? -20 : -10}
                category={category}
                objectId={roomObjectId}
                rows={buildWiredContextMenuRows(wiredFurniMenu.items, false, '')}
                title={AvatarInfoUtilities.getObjectName(roomObjectId, category)?.name ?? ''}
                onClose={close}
                onRow={(row) => {
                    if (!row.enabled) return;

                    SendMessageComposer(new WiredContextMenuClickComposer(false, wiredFurniMenu.id, row.id));
                    close();
                }}
            />
        );
    };

    const wiredFurniMenuView = getWiredFurniMenuView();

    return (
        <NativeTextTree>
            {vipRequired && <VipRequiredView kind={vipRequired} onClose={() => setVipRequired(null)} />}
            {respectFailed && <RespectFailedView kind={respectFailed} onClose={() => setRespectFailed(null)} />}
            {confirmMode === MONSTERPLANT_SEED_CONFIRMATION && <MonsterPlantSeedConfirmView objectId={confirmingObjectId} onClose={closeConfirm} />}
            {confirmMode === PURCHASABLE_CLOTHING_CONFIRMATION && <PurchasableClothingConfirmView objectId={confirmingObjectId} onClose={closeConfirm} />}
            {confirmMode === EFFECTBOX_OPEN && <EffectBoxConfirmView objectId={confirmingObjectId} onClose={closeConfirm} />}
            {confirmMode === MYSTERYTROPHY_OPEN_DIALOG && <FurnitureMysteryTrophyOpenDialogView objectId={confirmingObjectId} onClose={closeConfirm} />}
            <FurnitureMysteryBoxOpenDialogView ownerId={objectOwnerId} />
            {wiredFurniMenuView}
            {!wiredFurniMenuView && objectId >= 0 && mode && (
                <ContextMenuView
                    category={RoomObjectCategory.FLOOR}
                    classNames={['octane-avatar-action-menu', 'octane-avatar-action-menu--own']}
                    collapsable={true}
                    fades={true}
                    objectId={objectId}
                    showCaretIcon={false}
                    onClose={onClose}
                >
                    {mode === ContextMenuEnum.FRIEND_FURNITURE && (
                        <>
                            <ContextMenuHeaderView>{LocalizeText('friendfurni.context.title')}</ContextMenuHeaderView>
                            <div className="air-avatar-menu-buttons">
                                <ContextMenuListItemView onClick={() => processAction('use_friend_furni')}>
                                    {LocalizeText('friendfurni.context.use')}
                                </ContextMenuListItemView>
                            </div>
                        </>
                    )}
                    {mode === ContextMenuEnum.MONSTERPLANT_SEED && (
                        <>
                            <ContextMenuHeaderView>{LocalizeText('furni.mnstr_seed.name')}</ContextMenuHeaderView>
                            <div className="air-avatar-menu-buttons">
                                <ContextMenuListItemView onClick={() => processAction('use_monsterplant_seed')}>
                                    {LocalizeText('widget.monsterplant_seed.button.use')}
                                </ContextMenuListItemView>
                            </div>
                        </>
                    )}
                    {mode === ContextMenuEnum.RANDOM_TELEPORT && (
                        <>
                            <ContextMenuHeaderView>{LocalizeText('furni.random_teleport.name')}</ContextMenuHeaderView>
                            <div className="air-avatar-menu-buttons">
                                <ContextMenuListItemView onClick={() => processAction('use_random_teleport')}>
                                    {LocalizeText('widget.random_teleport.button.use')}
                                </ContextMenuListItemView>
                            </div>
                        </>
                    )}
                    {mode === ContextMenuEnum.PURCHASABLE_CLOTHING && (
                        <>
                            <ContextMenuHeaderView>{LocalizeText('furni.generic_usable.name')}</ContextMenuHeaderView>
                            <div className="air-avatar-menu-buttons">
                                <ContextMenuListItemView onClick={() => processAction('use_purchaseable_clothing')}>
                                    {LocalizeText('widget.generic_usable.button.use')}
                                </ContextMenuListItemView>
                            </div>
                        </>
                    )}
                    {mode === ContextMenuEnum.MYSTERY_BOX && (
                        <>
                            <ContextMenuHeaderView>{LocalizeText('mysterybox.context.title')}</ContextMenuHeaderView>
                            <div className="air-avatar-menu-buttons">
                                <ContextMenuListItemView onClick={() => processAction('use_mystery_box')}>
                                    {LocalizeText(`mysterybox.context.${isOwner ? 'owner' : 'other'}.use`)}
                                </ContextMenuListItemView>
                            </div>
                        </>
                    )}
                    {mode === ContextMenuEnum.MYSTERY_TROPHY && (
                        <>
                            <ContextMenuHeaderView>{LocalizeText('mysterytrophy.header.title')}</ContextMenuHeaderView>
                            <div className="air-avatar-menu-buttons">
                                <ContextMenuListItemView onClick={() => processAction('use_mystery_trophy')}>
                                    {LocalizeText('friendfurni.context.use')}
                                </ContextMenuListItemView>
                            </div>
                        </>
                    )}
                    {mode === GROUP_FURNITURE && groupData && (
                        <>
                            <ContextMenuHeaderView
                                className="cursor-pointer octane-context-menu-header--group"
                                onClick={() => GetGroupInformation(groupData.guildId)}
                            >
                                <span>{groupData.guildName}</span>
                            </ContextMenuHeaderView>
                            <div className="air-avatar-menu-buttons">
                                {!isGroupMember && (
                                    <ContextMenuListItemView onClick={() => processAction('join_group')}>
                                        {LocalizeText('widget.furniture.button.join.group')}
                                    </ContextMenuListItemView>
                                )}
                                <ContextMenuListItemView onClick={() => processAction('go_to_group_homeroom')}>
                                    {LocalizeText('widget.furniture.button.go.to.group.home.room')}
                                </ContextMenuListItemView>
                                {groupData.guildHasReadableForum && (
                                    <ContextMenuListItemView onClick={() => processAction('open_forum')}>
                                        {LocalizeText('widget.furniture.button.open_group_forum')}
                                    </ContextMenuListItemView>
                                )}
                            </div>
                        </>
                    )}
                </ContextMenuView>
            )}
        </NativeTextTree>
    );
};
