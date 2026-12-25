import {
    BotForceOpenContextMenuEvent,
    BotSkillListUpdateEvent,
    GetRoomEngine,
    GetSessionDataManager,
    RoomEngineObjectEvent,
    RoomEngineUseProductEvent,
    RoomObjectCategory,
    RoomObjectType,
    RoomObjectVariable,
    RoomSessionFavoriteGroupUpdateEvent,
    RoomSessionPetInfoUpdateEvent,
    RoomSessionUserBadgesEvent,
    RoomSessionUserDataUpdateEvent,
    RoomSessionUserFigureUpdateEvent
} from '@octane/renderer';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    AvatarInfoFurni,
    AvatarInfoName,
    AvatarInfoPet,
    AvatarInfoRentableBot,
    AvatarInfoUser,
    AvatarInfoUtilities,
    applyRentableBotSkillList,
    CanManipulateFurniture,
    type IAvatarInfo,
    IsOwnerOfFurniture,
    RoomWidgetUpdateRoomObjectEvent,
    type UseProductItem
} from '../../../api';
import { useMessageEvent, useOctaneEvent, useUiEvent } from '../../events';
import { useFriends } from '../../friends';
import { useWired } from '../../wired';
import { useObjectDeselectedEvent, useObjectRollOutEvent, useObjectRollOverEvent, useObjectSelectedEvent } from '../engine';
import { useRoom } from '../useRoom';
import { collectUseProductBubbles, isUseProductFromInventory } from './avatarInfo.products';
import { applyFavouriteGroupUpdate, applyUserBadgesUpdate, applyUserFigureUpdate } from './avatarInfo.reducers';

// Time window after a directional / move-state user click during
// which the context menu must NOT open. Set on `globalThis.__octaneAvatarClickControl`
// by the click-routing code in the room engine.
const CLICK_USER_DEBOUNCE_MS = 120;
/** Flash asks an open pet infostand's info again this often. */
export const PET_INFO_REFRESH_MS = 3000;

interface OctaneAvatarClickControl {
    suppressMenuUntil: number;
}

const getAvatarClickControl = (): OctaneAvatarClickControl | null =>
    (globalThis as unknown as { __octaneAvatarClickControl?: OctaneAvatarClickControl }).__octaneAvatarClickControl ?? null;

const useAvatarInfoWidgetState = () => {
    const [avatarInfo, setAvatarInfo] = useState<IAvatarInfo>(null);
    const [activeNameBubble, setActiveNameBubble] = useState<AvatarInfoName>(null);
    const [nameBubbles, setNameBubbles] = useState<AvatarInfoName[]>([]);
    const [productBubbles, setProductBubbles] = useState<UseProductItem[]>([]);
    const [confirmingProduct, setConfirmingProduct] = useState<UseProductItem>(null);
    const [pendingPetId, setPendingPetId] = useState<number>(-1);
    const [isDecorating, setIsDecorating] = useState(false);
    const pendingAvatarInfoTimeout = useRef<ReturnType<typeof setTimeout>>(null);
    // AIR keeps the last rentable bot it showed (class_2504) after its menu closes, so the server's
    // BotForceOpenContextMenu can reopen it and BotSkillListUpdate can refresh it.
    const lastRentableBot = useRef<AvatarInfoRentableBot>(null);
    const { friends = [] } = useFriends('friends');
    const { selectObjectForWired = null } = useWired('selectObjectForWired');
    const { roomSession = null } = useRoom('roomSession');

    const clearPendingAvatarInfo = useCallback(() => {
        // Any other selection, or none, drops the pet whose info is still on its way: its late reply used to replace
        // the card of the user picked next, or reopen the infostand after it was closed.
        setPendingPetId(-1);

        if (!pendingAvatarInfoTimeout.current) return;

        clearTimeout(pendingAvatarInfoTimeout.current);
        pendingAvatarInfoTimeout.current = null;
    }, []);

    const isAvatarMenuBlocked = () => {
        const control = getAvatarClickControl();

        return !!control && control.suppressMenuUntil > Date.now();
    };

    const removeNameBubble = (index: number) => {
        // A bubble already gone (index -1) must not take the last one with it.
        if (index < 0) return;

        setNameBubbles((prevValue) => {
            const newValue = [...prevValue];

            newValue.splice(index, 1);

            return newValue;
        });
    };

    const removeProductBubble = (index: number) => {
        // The confirm is closed here, outside the updater, which must stay free of side effects.
        if (confirmingProduct && confirmingProduct === productBubbles[index]) setConfirmingProduct(null);

        setProductBubbles((prevValue) => {
            const newValue = [...prevValue];
            newValue.splice(index, 1);

            return newValue;
        });
    };

    const updateConfirmingProduct = (product: UseProductItem) => {
        setConfirmingProduct(product);
        setProductBubbles([]);
    };

    const getObjectName = (objectId: number, category: number) => {
        let name = AvatarInfoUtilities.getObjectName(objectId, category);

        if (!name) return;

        // getObjectName has no friend context; enrich it so the click-to-show-name
        // bubble also shows the friend relationship icon.
        if (category === RoomObjectCategory.UNIT) {
            const friend = friends.find((friend) => friend.id === name.id);

            if (friend) name = new AvatarInfoName(name.roomIndex, name.category, name.id, name.name, name.userType, true, friend.relationshipStatus);
        }

        setActiveNameBubble(name);

        if (category !== RoomObjectCategory.UNIT) setProductBubbles([]);
    };

    const getObjectInfo = (objectId: number, category: number) => {
        clearPendingAvatarInfo();

        let info: IAvatarInfo = null;

        switch (category) {
            case RoomObjectCategory.FLOOR:
            case RoomObjectCategory.WALL:
                info = AvatarInfoUtilities.getFurniInfo(objectId, category);

                if (info) selectObjectForWired(objectId, category);
                break;
            case RoomObjectCategory.UNIT: {
                const userData = roomSession.userDataManager.getUserDataByIndex(objectId);

                if (!userData) break;

                switch (userData.type) {
                    case RoomObjectType.PET:
                        roomSession.userDataManager.requestPetInfo(userData.webID);
                        setPendingPetId(userData.webID);
                        break;
                    case RoomObjectType.USER:
                        info = AvatarInfoUtilities.getUserInfo(category, userData);
                        break;
                    case RoomObjectType.BOT:
                        info = AvatarInfoUtilities.getBotInfo(category, userData);
                        break;
                    case RoomObjectType.RENTABLE_BOT: {
                        const botInfo = AvatarInfoUtilities.getRentableBotInfo(category, userData);
                        const last = lastRentableBot.current;

                        // As AIR's class_2504.populate: pushed commands survive only while the same bot is selected.
                        if (last && last.webID === botInfo.webID) botInfo.botSkillsWithCommands = [...last.botSkillsWithCommands];

                        info = botInfo;
                        break;
                    }
                }
            }
        }

        if (!info) return;

        if (category !== RoomObjectCategory.UNIT) {
            setAvatarInfo(info);
            return;
        }

        pendingAvatarInfoTimeout.current = setTimeout(() => {
            pendingAvatarInfoTimeout.current = null;

            if (isAvatarMenuBlocked()) return;

            setAvatarInfo(info);
        }, CLICK_USER_DEBOUNCE_MS);
    };

    useOctaneEvent<RoomSessionUserDataUpdateEvent>(RoomSessionUserDataUpdateEvent.USER_DATA_UPDATED, (event) => {
        if (!event.addedUsers.length) return;

        const addedNameBubbles: AvatarInfoName[] = [];

        event.addedUsers.forEach((user) => {
            if (user.type !== RoomObjectType.USER) return;

            // As AIR's dispatchOwnAvatarInfo: the own name over the own avatar once it is in the room, until
            // something else is selected.
            if (user.webID === GetSessionDataManager().userId) {
                addedNameBubbles.push(new AvatarInfoName(user.roomIndex, RoomObjectCategory.UNIT, user.webID, user.name, user.type));
                return;
            }

            const friend = friends.find((friend) => friend.id === user.webID);

            if (friend) {
                addedNameBubbles.push(
                    new AvatarInfoName(user.roomIndex, RoomObjectCategory.UNIT, user.webID, user.name, user.type, true, friend.relationshipStatus)
                );
            }
        });

        if (!addedNameBubbles.length) return;

        setNameBubbles((prevValue) => {
            const newValue = [...prevValue];

            addedNameBubbles.forEach((bubble) => {
                const oldIndex = newValue.findIndex((oldBubble) => oldBubble.id === bubble.id);

                if (oldIndex > -1) newValue.splice(oldIndex, 1);

                newValue.push(bubble);
            });

            return newValue;
        });
    });

    useOctaneEvent<RoomSessionPetInfoUpdateEvent>(RoomSessionPetInfoUpdateEvent.PET_INFO, (event) => {
        const petData = event.petInfo;

        if (!petData) return;

        // The pet whose infostand is open: its refreshed info (energy, happiness, experience...) replaces the shown one.
        const isShownPet = avatarInfo instanceof AvatarInfoPet && avatarInfo.id === petData.id;

        if (petData.id !== pendingPetId && !isShownPet) return;

        const petInfo = AvatarInfoUtilities.getPetInfo(petData);

        if (!petInfo) return;

        setAvatarInfo(petInfo);
        if (petData.id === pendingPetId) setPendingPetId(-1);
    });

    // As Flash: while a pet's infostand is open its info is asked again every 3 s, so the stats stay current.
    const shownPetId = avatarInfo instanceof AvatarInfoPet ? avatarInfo.id : -1;

    useEffect(() => {
        if (shownPetId < 0 || !roomSession) return;

        const interval = setInterval(() => roomSession.userDataManager.requestPetInfo(shownPetId), PET_INFO_REFRESH_MS);

        return () => clearInterval(interval);
    }, [shownPetId, roomSession]);

    useOctaneEvent<RoomEngineUseProductEvent>(RoomEngineUseProductEvent.USE_PRODUCT_FROM_ROOM, (event) => {
        const roomObject = GetRoomEngine().getRoomObject(roomSession.roomId, event.objectId, RoomObjectCategory.FLOOR);

        if (!roomObject || !IsOwnerOfFurniture(roomObject)) return;

        const ownerId = roomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_OWNER_ID);
        const typeId = roomObject.model.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID);
        const furniData = GetSessionDataManager().getFloorItemData(typeId);
        const units = GetRoomEngine()
            .getRoomObjects(roomSession.roomId, RoomObjectCategory.UNIT)
            .map((unit) => ({ roomObjectId: unit.id, userData: roomSession.userDataManager.getUserDataByIndex(unit.id) }));
        const useProductBubbles = collectUseProductBubbles(furniData, ownerId, event.objectId, units);

        if (!useProductBubbles) return;

        setConfirmingProduct(null);

        if (useProductBubbles.length) setProductBubbles(useProductBubbles);
    });

    // AIR ROSM_USE_PRODUCT_FROM_INVENTORY: the inventory's "Use" on a pet product offers the user's own pets it
    // fits, as a product lying in the room does. The bubbles carry the furni type and the inventory item's id.
    useOctaneEvent<RoomEngineUseProductEvent>(RoomEngineUseProductEvent.USE_PRODUCT_FROM_INVENTORY, (event) => {
        const furniData = GetSessionDataManager().getFloorItemData(event.furnitureTypeId);

        if (!furniData) return;

        const units = GetRoomEngine()
            .getRoomObjects(roomSession.roomId, RoomObjectCategory.UNIT)
            .map((unit) => ({ roomObjectId: unit.id, userData: roomSession.userDataManager.getUserDataByIndex(unit.id) }));
        const useProductBubbles = collectUseProductBubbles(furniData, GetSessionDataManager().userId, event.furnitureTypeId, units, event.inventoryStripId);

        if (!useProductBubbles) return;

        setConfirmingProduct(null);

        if (useProductBubbles.length) setProductBubbles(useProductBubbles);
    });

    useOctaneEvent<RoomEngineObjectEvent>(RoomEngineObjectEvent.REQUEST_MANIPULATION, (event) => {
        if (!CanManipulateFurniture(roomSession, event.objectId, event.category)) return;

        setIsDecorating(true);
    });

    useMessageEvent<BotSkillListUpdateEvent>(BotSkillListUpdateEvent, (event) => {
        const parser = event.getParser();

        if (!parser) return;

        const userData = roomSession?.userDataManager?.getRentableBotData(parser.botId);

        if (userData) userData.botSkills = parser.skillList.map((skill) => skill.id);

        const last = lastRentableBot.current;

        if (!last || last.webID !== parser.botId) return;

        const updated = applyRentableBotSkillList(last, parser.skillList);

        lastRentableBot.current = updated;

        // AIR refreshes an open menu but does not open a closed one for a skill list.
        setAvatarInfo((prev) => (prev instanceof AvatarInfoRentableBot && prev.webID === parser.botId ? updated : prev));
    });

    useMessageEvent<BotForceOpenContextMenuEvent>(BotForceOpenContextMenuEvent, (event) => {
        const parser = event.getParser();
        const last = lastRentableBot.current;

        if (!parser || !last || last.webID !== parser.botId || !roomSession) return;

        const userData = roomSession.userDataManager.getRentableBotData(parser.botId);

        if (!userData) return;

        const info = AvatarInfoUtilities.getRentableBotInfo(RoomObjectCategory.UNIT, userData);

        info.botSkillsWithCommands = [...last.botSkillsWithCommands];

        if (last.botSkillsWithCommands.length) info.botSkills = last.botSkillsWithCommands.map((skill) => skill.id);

        lastRentableBot.current = info;
        setAvatarInfo(info);
    });

    useOctaneEvent<RoomSessionUserBadgesEvent>(RoomSessionUserBadgesEvent.RSUBE_BADGES, (event) => {
        setAvatarInfo((prev) => applyUserBadgesUpdate(prev, event));
    });

    useOctaneEvent<RoomSessionUserFigureUpdateEvent>(RoomSessionUserFigureUpdateEvent.USER_FIGURE, (event) => {
        setAvatarInfo((prev) => applyUserFigureUpdate(prev, event));
    });

    useOctaneEvent<RoomSessionFavoriteGroupUpdateEvent>(RoomSessionFavoriteGroupUpdateEvent.FAVOURITE_GROUP_UPDATE, (event) => {
        setAvatarInfo((prev) => applyFavouriteGroupUpdate(prev, event, (groupId) => GetSessionDataManager().getGroupBadge(groupId)));
    });

    useObjectSelectedEvent((event) => {
        getObjectInfo(event.id, event.category);
    });

    useObjectDeselectedEvent(() => {
        clearPendingAvatarInfo();
        setAvatarInfo(null);
        setProductBubbles([]);
    });

    useObjectRollOverEvent((event) => {
        if ((avatarInfo && !(avatarInfo instanceof AvatarInfoFurni)) || event.category !== RoomObjectCategory.UNIT) return;

        getObjectName(event.id, event.category);
    });

    useObjectRollOutEvent((event) => {
        if (!activeNameBubble || event.category !== RoomObjectCategory.UNIT || activeNameBubble.roomIndex !== event.id) return;

        setActiveNameBubble(null);
    });

    useUiEvent<RoomWidgetUpdateRoomObjectEvent>([RoomWidgetUpdateRoomObjectEvent.FURNI_REMOVED, RoomWidgetUpdateRoomObjectEvent.USER_REMOVED], (event) => {
        if (activeNameBubble && activeNameBubble.category === event.category && activeNameBubble.roomIndex === event.id) setActiveNameBubble(null);

        if (event.category === RoomObjectCategory.UNIT) {
            let index = nameBubbles.findIndex((bubble) => bubble.roomIndex === event.id);

            if (index > -1) setNameBubbles((prevValue) => prevValue.filter((bubble) => bubble.roomIndex !== event.id));

            index = productBubbles.findIndex((bubble) => bubble.id === event.id);

            if (index > -1) setProductBubbles((prevValue) => prevValue.filter((bubble) => bubble.id !== event.id));

            // The confirm names the pet by its room index: once the pet is gone, Use would go to a pet that left and
            // the preview click would select whoever gets that index next.
            if (confirmingProduct && confirmingProduct.id === event.id) setConfirmingProduct(null);
        } else if (event.category === RoomObjectCategory.FLOOR) {
            // The bubbles name the product furni in requestRoomObjectId: comparing their id never matched, so the
            // bubbles and the confirm stayed after the shampoo or the food was picked up.
            // A product from the inventory is no room object: its bubbles keep a furni type id there, which must not
            // be taken for the furni that just left.
            const isRemovedProduct = (bubble: UseProductItem) => !isUseProductFromInventory(bubble) && bubble.requestRoomObjectId === event.id;

            if (productBubbles.some(isRemovedProduct)) {
                setProductBubbles((prevValue) => prevValue.filter((bubble) => !isRemovedProduct(bubble)));
            }

            if (confirmingProduct && isRemovedProduct(confirmingProduct)) setConfirmingProduct(null);
        }

        if (avatarInfo) {
            if (avatarInfo instanceof AvatarInfoFurni) {
                if (avatarInfo.id === event.id) setAvatarInfo(null);
            } else if (avatarInfo instanceof AvatarInfoUser || avatarInfo instanceof AvatarInfoRentableBot || avatarInfo instanceof AvatarInfoPet) {
                if (avatarInfo.roomIndex === event.id) setAvatarInfo(null);
            }
        }
    });

    useEffect(() => {
        if (!(avatarInfo instanceof AvatarInfoRentableBot)) return;

        lastRentableBot.current = avatarInfo;
    }, [avatarInfo]);

    useEffect(() => {
        if (!avatarInfo) return;

        setActiveNameBubble(null);
        setNameBubbles([]);
        setProductBubbles([]);
    }, [avatarInfo]);

    useEffect(() => {
        if (!activeNameBubble) return;

        setNameBubbles([]);
    }, [activeNameBubble]);

    useEffect(() => {
        return () => clearPendingAvatarInfo();
    }, [clearPendingAvatarInfo]);

    useEffect(() => {
        const refreshFurnitureInfo = () => {
            setAvatarInfo((prevValue) => {
                if (!(prevValue instanceof AvatarInfoFurni)) return prevValue;

                return AvatarInfoUtilities.getFurniInfo(prevValue.id, prevValue.category) || prevValue;
            });
        };

        window.addEventListener('octane-localization-updated', refreshFurnitureInfo);

        return () => window.removeEventListener('octane-localization-updated', refreshFurnitureInfo);
    }, []);

    useEffect(() => {
        if (!roomSession) return;

        roomSession.isDecorating = isDecorating;
    }, [roomSession, isDecorating]);

    return {
        avatarInfo,
        setAvatarInfo,
        activeNameBubble,
        setActiveNameBubble,
        nameBubbles,
        productBubbles,
        confirmingProduct,
        isDecorating,
        setIsDecorating,
        removeNameBubble,
        removeProductBubble,
        updateConfirmingProduct,
        getObjectName
    };
};

export const useAvatarInfoWidget = useAvatarInfoWidgetState;
