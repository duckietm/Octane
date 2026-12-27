import {
    AddLinkEventTracker,
    GetRoomEngine,
    GetSessionDataManager,
    type ILinkEventTracker,
    RemoveLinkEventTracker,
    RoomEngineEvent,
    RoomEngineObjectEvent,
    RoomEnterEffect,
    RoomObjectCategory,
    RoomObjectType,
    RoomSessionDanceEvent,
    WiredContextMenuClickComposer
} from '@octane/renderer';
import { type FC, useCallback, useEffect, useRef, useState } from 'react';
import {
    AvatarInfoFurni,
    AvatarInfoPet,
    AvatarInfoRentableBot,
    AvatarInfoUser,
    GetConfigurationValue,
    type IAvatarInfo,
    RoomWidgetUpdateRentableBotChatEvent,
    RoomWidgetUpdateRentableBotTextSkillEvent,
    RoomWidgetUpdateRoomObjectEvent,
    SendMessageComposer
} from '../../../../api';
import { localizeWithFallback } from '../../../../api/utils/localizeWithFallback';
import { buildWiredContextMenuRows, type IWiredContextMenuRow } from '../../../../api/wired/WiredContextMenu';
import { Column, LayoutFurniIconImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldInfoDrawer } from '../../../../common/handheld/HandheldInfoDrawer';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useAvatarInfoWidget, useFurniPickupGuard, useIsHandheld, useOctaneEvent, useRoom, useUiEvent, useUserDataSnapshot } from '../../../../hooks';
import { useWiredContextMenuEvents } from '../../../../hooks/rooms/widgets/useWiredContextMenuEvents';
import { useWiredContextMenuStore } from '../../../../hooks/rooms/widgets/wiredContextMenuStore';
import { WiredContextMenuView } from '../context-menu/WiredContextMenuView';
import { AvatarInfoEffectsView } from './AvatarInfoEffectsView';
import { AvatarInfoPetRenameView } from './AvatarInfoPetRenameView';
import { AvatarInfoPetTrainingPanelView } from './AvatarInfoPetTrainingPanelView';
import { AvatarInfoRentableBotChatView } from './AvatarInfoRentableBotChatView';
import { AvatarInfoRentableBotTextSkillView } from './AvatarInfoRentableBotTextSkillView';
import { AvatarInfoUseProductConfirmView } from './AvatarInfoUseProductConfirmView';
import { AvatarInfoUseProductView } from './AvatarInfoUseProductView';
import { HandheldUnitDrawerView } from './infostand/HandheldUnitDrawerView';
import { InfoStandWidgetBotView } from './infostand/InfoStandWidgetBotView';
import { InfoStandWidgetFurniView } from './infostand/InfoStandWidgetFurniView';
import { InfoStandWidgetPetView } from './infostand/InfoStandWidgetPetView';
import { InfoStandWidgetRentableBotView } from './infostand/InfoStandWidgetRentableBotView';
import { InfoStandWidgetUserView } from './infostand/InfoStandWidgetUserView';
import { AvatarInfoNewUserHelpView } from './menu/AvatarInfoNewUserHelpView';
import { AvatarInfoWidgetAvatarView } from './menu/AvatarInfoWidgetAvatarView';
import { AvatarInfoWidgetDecorateView } from './menu/AvatarInfoWidgetDecorateView';
import { AvatarInfoWidgetNameView } from './menu/AvatarInfoWidgetNameView';
import { AvatarInfoWidgetOwnAvatarView } from './menu/AvatarInfoWidgetOwnAvatarView';
import { AvatarInfoWidgetOwnPetView } from './menu/AvatarInfoWidgetOwnPetView';
import { AvatarInfoWidgetPetView } from './menu/AvatarInfoWidgetPetView';
import { AvatarInfoWidgetRentableBotView } from './menu/AvatarInfoWidgetRentableBotView';

export const AvatarInfoWidgetView: FC = () => {
    const BLOCK_MENU_WINDOW_MS = 500;
    const BLOCK_ROTATE_WINDOW_MS = 500;
    const [isGameMode, setGameMode] = useState(false);
    const { pickupRoomObject } = useFurniPickupGuard();
    const [isDancing, setIsDancing] = useState(false);
    const [effectsOpen, setEffectsOpen] = useState(false);
    const [isTouchLayout, setIsTouchLayout] = useState(false);
    const [mobileFurniDetailsOpen, setMobileFurniDetailsOpen] = useState(false);
    const [mobileUserDetailsOpen, setMobileUserDetailsOpen] = useState(false);
    // Phone drawer: peeking (false) or open (true). It survives a swap to another object and folds again once nothing is selected.
    const [drawerExpanded, setDrawerExpanded] = useState(false);
    // Phone drawer: the pet or bot whose sub-page (commands, name, speech) is open, so its back button can return to it.
    const subPageOriginRef = useRef<IAvatarInfo>(null);
    const [rentableBotChatEvent, setRentableBotChatEvent] = useState<RoomWidgetUpdateRentableBotChatEvent>(null);
    const [rentableBotTextSkillEvent, setRentableBotTextSkillEvent] = useState<RoomWidgetUpdateRentableBotTextSkillEvent>(null);
    const [renamingPet, setRenamingPet] = useState<AvatarInfoPet>(null);
    const {
        avatarInfo = null,
        setAvatarInfo = null,
        activeNameBubble = null,
        setActiveNameBubble = null,
        nameBubbles = [],
        removeNameBubble = null,
        productBubbles = [],
        confirmingProduct = null,
        updateConfirmingProduct = null,
        removeProductBubble = null,
        isDecorating = false,
        setIsDecorating = null
    } = useAvatarInfoWidget();
    const { roomSession = null } = useRoom('roomSession');
    const isHandheld = useIsHandheld();
    const { userId: sessionUserId, userName: sessionUserName } = useUserDataSnapshot();
    const wiredUnitMenu = useWiredContextMenuStore((state) => state.unitMenu);
    const wiredFurniMenu = useWiredContextMenuStore((state) => state.furniMenu);

    useWiredContextMenuEvents();

    const updateAvatarClickControl = useCallback((updates: { suppressMenuUntil?: number; suppressRotateUntil?: number }) => {
        const globalScope = globalThis as unknown as { __octaneAvatarClickControl?: { suppressMenuUntil: number; suppressRotateUntil: number } };

        if (!globalScope.__octaneAvatarClickControl) {
            globalScope.__octaneAvatarClickControl = {
                suppressMenuUntil: 0,
                suppressRotateUntil: 0
            };
        }

        Object.assign(globalScope.__octaneAvatarClickControl, updates);
    }, []);

    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.NORMAL_MODE, () => {
        if (isGameMode) setGameMode(false);
    });

    useOctaneEvent<RoomEngineEvent>(RoomEngineEvent.GAME_MODE, () => {
        if (!isGameMode) setGameMode(true);
    });

    useEffect(() => {
        const query = window.matchMedia('(pointer: coarse), (hover: none)');
        const updateTouchLayout = () => setIsTouchLayout(query.matches);

        updateTouchLayout();
        query.addEventListener('change', updateTouchLayout);

        return () => query.removeEventListener('change', updateTouchLayout);
    }, []);

    useOctaneEvent<RoomSessionDanceEvent>(RoomSessionDanceEvent.RSDE_DANCE, (event) => {
        if (event.roomIndex !== roomSession.ownRoomIndex) return;

        setIsDancing(event.danceId !== 0);
    });

    useUiEvent<RoomWidgetUpdateRentableBotChatEvent>(RoomWidgetUpdateRentableBotChatEvent.UPDATE_CHAT, (event) => setRentableBotChatEvent(event));

    useUiEvent<RoomWidgetUpdateRentableBotTextSkillEvent>(RoomWidgetUpdateRentableBotTextSkillEvent.UPDATE_TEXT_SKILL, (event) =>
        setRentableBotTextSkillEvent(event)
    );

    // A bot or pet that leaves the room (picked up, kicked) takes its name / motto / speech window and its rename
    // window with it: the server ignored their save for a unit that is gone, and the window closed as if it had worked.
    useUiEvent<RoomWidgetUpdateRoomObjectEvent>(RoomWidgetUpdateRoomObjectEvent.USER_REMOVED, (event) => {
        if (event.category !== RoomObjectCategory.UNIT) return;

        if (rentableBotChatEvent?.objectId === event.id) setRentableBotChatEvent(null);
        if (rentableBotTextSkillEvent?.objectId === event.id) setRentableBotTextSkillEvent(null);
        if (renamingPet?.roomIndex === event.id) setRenamingPet(null);
    });

    useOctaneEvent<RoomEngineObjectEvent>(RoomEngineObjectEvent.REQUEST_PICKUP, (event) => pickupRoomObject(event.objectId, event.category));

    useOctaneEvent<RoomEngineObjectEvent>(RoomEngineObjectEvent.REQUEST_MANIPULATION, (event) => {
        if (!(avatarInfo instanceof AvatarInfoFurni)) return;
        if (event.category !== avatarInfo.category || event.objectId !== avatarInfo.id) return;

        setMobileFurniDetailsOpen(false);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'hide':
                        setAvatarInfo(null);
                        setActiveNameBubble(null);

                        if (roomSession) GetRoomEngine().clearSelectedAvatar(roomSession.roomId);
                        return;
                    case 'block-menu':
                        updateAvatarClickControl({ suppressMenuUntil: Date.now() + BLOCK_MENU_WINDOW_MS });
                        setAvatarInfo(null);
                        setActiveNameBubble(null);
                        return;
                    case 'block-rotate':
                        updateAvatarClickControl({ suppressRotateUntil: Date.now() + BLOCK_ROTATE_WINDOW_MS });
                        return;
                    // Phone layout: a long press on an avatar selected it and asks for its action menu.
                    case 'handheld-actions':
                        setMobileUserDetailsOpen(true);
                        setDrawerExpanded(true);
                        return;
                }
            },
            eventUrlPrefix: 'avatar-info/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [roomSession, setActiveNameBubble, setAvatarInfo, updateAvatarClickControl]);

    useEffect(() => {
        if (avatarInfo?.type !== AvatarInfoFurni.FURNI) {
            setMobileFurniDetailsOpen(false);
        }

        if (avatarInfo?.type !== AvatarInfoUser.OWN_USER && avatarInfo?.type !== AvatarInfoUser.PEER) {
            setMobileUserDetailsOpen(false);
        }

        if (!avatarInfo) setDrawerExpanded(false);
        else if (avatarInfo.type === AvatarInfoPet.PET_INFO || avatarInfo.type === AvatarInfoRentableBot.RENTABLE_BOT) subPageOriginRef.current = avatarInfo;
    }, [avatarInfo]);

    /**
     * AIR applyWiredMenuResponse: whether the unit's normal menu is a real menu (not the plain name bubble of a bot;
     * a rentable bot only when it shows actions), so the WIRED menu may offer the way back to it.
     */
    const hasNormalUnitMenu = (roomIndex: number) => {
        const userData = roomSession?.userDataManager?.getUserDataByIndex(roomIndex);

        switch (userData?.type) {
            case RoomObjectType.USER:
            case RoomObjectType.PET:
                return true;
            case RoomObjectType.RENTABLE_BOT: {
                if (!(avatarInfo instanceof AvatarInfoRentableBot) || avatarInfo.roomIndex !== roomIndex) return false;

                return avatarInfo.amIOwner || avatarInfo.amIAnyRoomController || (avatarInfo.botSkillsWithCommands?.length ?? 0) > 0;
            }
            default:
                return false;
        }
    };

    /** The WIRED menu of the selected unit, in place of its normal menu (no menus in game mode). */
    const getWiredUnitMenuView = () => {
        if (!roomSession || isGameMode || !wiredUnitMenu) return null;

        const { roomIndex } = wiredUnitMenu;
        const userData = roomSession.userDataManager?.getUserDataByIndex(roomIndex);
        const rows = buildWiredContextMenuRows(
            wiredUnitMenu.items,
            wiredUnitMenu.openMenu && hasNormalUnitMenu(roomIndex),
            localizeWithFallback('wired.context_menu.normal', 'Back to the normal menu')
        );

        const closeMenu = () => {
            useWiredContextMenuStore.getState().closeUnitMenu();
            setAvatarInfo(null);
        };

        const onRow = (row: IWiredContextMenuRow) => {
            // The way back shows the normal menu that waited behind this one.
            if (row.back) {
                useWiredContextMenuStore.getState().closeUnitMenu();
                return;
            }

            if (!row.enabled) return;

            SendMessageComposer(new WiredContextMenuClickComposer(true, roomIndex, row.id));
            closeMenu();
        };

        return (
            <WiredContextMenuView
                category={RoomObjectCategory.UNIT}
                objectId={roomIndex}
                rows={rows}
                title={userData?.name ?? ''}
                userType={userData?.type}
                onClose={closeMenu}
                onRow={onRow}
            />
        );
    };

    /** The WIRED menu of the selected furni inside its phone drawer (the desktop bubble is the furniture context menu's). */
    const getWiredFurniDrawerMenu = () => {
        if (!roomSession || isGameMode || !wiredFurniMenu || !(avatarInfo instanceof AvatarInfoFurni)) return null;

        const id = avatarInfo.category === RoomObjectCategory.WALL ? -Math.abs(avatarInfo.id) : Math.abs(avatarInfo.id);

        if (id !== wiredFurniMenu.id) return null;

        return (
            <WiredContextMenuView
                category={avatarInfo.category}
                objectId={avatarInfo.id}
                rows={buildWiredContextMenuRows(wiredFurniMenu.items, false, '')}
                title={avatarInfo.name}
                onClose={() => useWiredContextMenuStore.getState().closeFurniMenu()}
                onRow={(row) => {
                    if (!row.enabled) return;

                    SendMessageComposer(new WiredContextMenuClickComposer(false, id, row.id));
                    useWiredContextMenuStore.getState().closeFurniMenu();
                }}
            />
        );
    };

    /** The menu of the selected avatar: the bubble over it on the desktop, the action buttons of the drawer on a phone. */
    const getMenuView = (forDrawer: boolean = false) => {
        if (!roomSession || isGameMode) return null;

        // A unit with WIRED menu items shows that menu instead of its normal one.
        if (wiredUnitMenu) return isHandheld && !forDrawer ? null : getWiredUnitMenuView();

        if (activeNameBubble && !forDrawer) return <AvatarInfoWidgetNameView nameInfo={activeNameBubble} onClose={() => setActiveNameBubble(null)} />;

        // On a phone the drawer shows the menu; only the name bubble floats over the room.
        if (isHandheld && !forDrawer) return null;

        if (avatarInfo) {
            switch (avatarInfo.type) {
                // AIR has no bubble over furni: move, rotate and pick up stay in the infostand.
                case AvatarInfoFurni.FURNI:
                    return null;
                case AvatarInfoUser.OWN_USER:
                case AvatarInfoUser.PEER: {
                    const info = avatarInfo as AvatarInfoUser;

                    if (isTouchLayout && !mobileUserDetailsOpen && !forDrawer) return null;

                    if (GetConfigurationValue('user.tags.enabled')) GetSessionDataManager().getUserTags(info.roomIndex);

                    if (info.isSpectatorMode) return null;

                    if (info.isOwnUser) {
                        if (RoomEnterEffect.isRunning())
                            return forDrawer ? null : <AvatarInfoNewUserHelpView avatarInfo={info} onClose={() => setAvatarInfo(null)} />;

                        return (
                            <NativeTextTree>
                                <AvatarInfoWidgetOwnAvatarView
                                    avatarInfo={info}
                                    isDancing={isDancing}
                                    setIsDecorating={setIsDecorating}
                                    onShowEffects={() => setEffectsOpen(true)}
                                    onClose={() => setAvatarInfo(null)}
                                />
                            </NativeTextTree>
                        );
                    }

                    return <AvatarInfoWidgetAvatarView avatarInfo={info} onClose={() => setAvatarInfo(null)} />;
                }
                case AvatarInfoPet.PET_INFO: {
                    const info = avatarInfo as AvatarInfoPet;

                    if (info.isOwner)
                        return <AvatarInfoWidgetOwnPetView avatarInfo={info} onClose={() => setAvatarInfo(null)} onRename={() => setRenamingPet(info)} />;

                    return <AvatarInfoWidgetPetView avatarInfo={info} onClose={() => setAvatarInfo(null)} />;
                }
                case AvatarInfoRentableBot.RENTABLE_BOT: {
                    return <AvatarInfoWidgetRentableBotView avatarInfo={avatarInfo as AvatarInfoRentableBot} onClose={() => setAvatarInfo(null)} />;
                }
            }
        }

        return null;
    };

    const getInfostandView = () => {
        if (!avatarInfo) return null;

        switch (avatarInfo.type) {
            case AvatarInfoFurni.FURNI:
                // The phone layout shows the full infostand in its sheet straight away.
                if (isTouchLayout && !isHandheld && !isDecorating) {
                    const info = avatarInfo as AvatarInfoFurni;

                    if (!mobileFurniDetailsOpen) {
                        return (
                            <NativeTextTree>
                                <BaseButton className="octane-mobile-furni-infostand-trigger" type="button" onClick={() => setMobileFurniDetailsOpen(true)}>
                                    <LayoutFurniIconImageView productType={info.productType} productClassId={info.spriteId} />
                                </BaseButton>
                            </NativeTextTree>
                        );
                    }
                }

                return <InfoStandWidgetFurniView avatarInfo={avatarInfo as AvatarInfoFurni} onClose={() => setAvatarInfo(null)} />;
            case AvatarInfoUser.OWN_USER:
            case AvatarInfoUser.PEER:
                return <InfoStandWidgetUserView avatarInfo={avatarInfo as AvatarInfoUser} setAvatarInfo={setAvatarInfo} onClose={() => setAvatarInfo(null)} />;
            case AvatarInfoUser.BOT:
                return <InfoStandWidgetBotView avatarInfo={avatarInfo as AvatarInfoUser} onClose={() => setAvatarInfo(null)} />;
            case AvatarInfoRentableBot.RENTABLE_BOT:
                return <InfoStandWidgetRentableBotView avatarInfo={avatarInfo as AvatarInfoRentableBot} onClose={() => setAvatarInfo(null)} />;
            case AvatarInfoPet.PET_INFO:
                return <InfoStandWidgetPetView avatarInfo={avatarInfo as AvatarInfoPet} onClose={() => setAvatarInfo(null)} />;
        }
    };

    const closeDrawer = () => setAvatarInfo(null);

    /** Phone layout: a unit whose normal menu may not open still shows its WIRED menu, in a drawer of its own. */
    const getWiredUnitOnlyDrawer = () => {
        const menu = getMenuView(true);

        if (!menu || !wiredUnitMenu) return null;

        return (
            <HandheldInfoDrawer
                actions={menu}
                actionsLabel={localizeWithFallback('wired.context_menu.title', 'WIRED')}
                label={localizeWithFallback('octane.handheld.drawer.title', 'Selected in the room')}
                title={roomSession?.userDataManager?.getUserDataByIndex(wiredUnitMenu.roomIndex)?.name ?? ''}
                onClose={() => useWiredContextMenuStore.getState().closeUnitMenu()}
            />
        );
    };

    /** Phone layout: one drawer for whatever is selected. A furni's infostand builds its own drawer content. */
    const getHandheldDrawer = () => {
        if (avatarInfo.type === AvatarInfoFurni.FURNI)
            return (
                <InfoStandWidgetFurniView
                    avatarInfo={avatarInfo as AvatarInfoFurni}
                    handheld={{ expanded: drawerExpanded, onExpandedChange: setDrawerExpanded, menu: getWiredFurniDrawerMenu() }}
                    onClose={closeDrawer}
                />
            );

        return (
            <HandheldUnitDrawerView
                avatarInfo={avatarInfo}
                details={getInfostandView()}
                expanded={drawerExpanded}
                menu={getMenuView(true)}
                onClose={closeDrawer}
                onExpandedChange={setDrawerExpanded}
            />
        );
    };

    /**
     * Phone layout: the back button of a pet's or bot's sub-page shows that pet or bot again, but only when the page
     * belongs to the remembered unit (another pet or bot may have been tapped since) and that unit is still in the room.
     * Otherwise the page just closes, instead of opening a drawer for a unit that left or a different one.
     */
    const backToOrigin = isHandheld
        ? (unitId: number) => {
              const origin = subPageOriginRef.current;

              if (!origin || !roomSession?.userDataManager) return;

              if (origin instanceof AvatarInfoPet) {
                  if (origin.id !== unitId || roomSession.userDataManager.getPetData(origin.id)?.roomIndex !== origin.roomIndex) return;
              } else if (origin instanceof AvatarInfoRentableBot) {
                  if (origin.webID !== unitId || roomSession.userDataManager.getUserDataByIndex(origin.roomIndex)?.webID !== origin.webID) return;
              } else return;

              setAvatarInfo(origin);
          }
        : undefined;

    return (
        <NativeTextTree>
            {isDecorating && (
                <AvatarInfoWidgetDecorateView
                    roomIndex={roomSession.ownRoomIndex}
                    setIsDecorating={setIsDecorating}
                    userId={sessionUserId}
                    userName={sessionUserName}
                />
            )}
            {getMenuView()}
            {effectsOpen && <AvatarInfoEffectsView onClose={() => setEffectsOpen(false)} />}
            {avatarInfo && isHandheld && getHandheldDrawer()}
            {!avatarInfo && isHandheld && getWiredUnitOnlyDrawer()}
            {avatarInfo && !isHandheld && (
                <Column alignItems="end" className="octane-infostand-area absolute right-2.5 bottom-16.25 pointer-events-none z-30 text-white">
                    {getInfostandView()}
                </Column>
            )}
            {nameBubbles.length > 0 &&
                nameBubbles.map((name) => (
                    // Keyed by the avatar, not the position: removing one bubble made the next take over its faded instance.
                    <AvatarInfoWidgetNameView key={name.roomIndex} nameInfo={name} onClose={() => removeNameBubble(nameBubbles.indexOf(name))} />
                ))}
            {productBubbles.length > 0 &&
                productBubbles.map((item, index) => {
                    return (
                        <AvatarInfoUseProductView
                            key={item.id}
                            item={item}
                            updateConfirmingProduct={updateConfirmingProduct}
                            onClose={() => removeProductBubble(index)}
                        />
                    );
                })}
            {rentableBotChatEvent && (
                <AvatarInfoRentableBotChatView
                    // The form seeds its fields from the event once: a new bot needs a new form, or Save writes
                    // the previous bot's chat onto it.
                    key={`${rentableBotChatEvent.botId}:${rentableBotChatEvent.chat}`}
                    chatEvent={rentableBotChatEvent}
                    onBack={
                        backToOrigin &&
                        (() => {
                            setRentableBotChatEvent(null);
                            backToOrigin(rentableBotChatEvent.botId);
                        })
                    }
                    onClose={() => setRentableBotChatEvent(null)}
                />
            )}
            {rentableBotTextSkillEvent && (
                <AvatarInfoRentableBotTextSkillView
                    key={`${rentableBotTextSkillEvent.botId}:${rentableBotTextSkillEvent.skillType}:${rentableBotTextSkillEvent.text}`}
                    skillEvent={rentableBotTextSkillEvent}
                    onBack={
                        backToOrigin &&
                        (() => {
                            setRentableBotTextSkillEvent(null);
                            backToOrigin(rentableBotTextSkillEvent.botId);
                        })
                    }
                    onClose={() => setRentableBotTextSkillEvent(null)}
                />
            )}
            {renamingPet && (
                <AvatarInfoPetRenameView
                    key={renamingPet.id}
                    pet={renamingPet}
                    onBack={
                        backToOrigin &&
                        (() => {
                            setRenamingPet(null);
                            backToOrigin(renamingPet.id);
                        })
                    }
                    onClose={() => setRenamingPet(null)}
                />
            )}
            {confirmingProduct && <AvatarInfoUseProductConfirmView item={confirmingProduct} onClose={() => updateConfirmingProduct(null)} />}
            <AvatarInfoPetTrainingPanelView onBack={backToOrigin} />
        </NativeTextTree>
    );
};
