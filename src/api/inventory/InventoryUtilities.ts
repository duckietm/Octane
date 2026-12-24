import {
    CreateLinkEvent,
    FurniturePlacePaintComposer,
    GetRoomEngine,
    GetRoomSessionManager,
    PetPlaceComposer,
    PetType,
    RoomObjectCategory,
    RoomObjectPlacementSource,
    RoomObjectType
} from '@octane/renderer';
import { IsPlayTestRestricted, SendMessageComposer } from '../octane';
import { onSessionReset } from '../octane/session/SessionLifecycle';
import { FurniCategory } from './FurniCategory';
import type { FurnitureItem } from './FurnitureItem';
import type { GroupItem } from './GroupItem';
import type { IBotItem } from './IBotItem';
import type { IPetItem } from './IPetItem';

let objectMoverRequested = false;
let itemIdInPlacing = -1;

// A placement belongs to the session it started in: the room it was for is gone with it.
onSessionReset(() => {
    objectMoverRequested = false;
    itemIdInPlacing = -1;
});

export const isObjectMoverRequested = () => objectMoverRequested;

export const setObjectMoverRequested = (flag: boolean) => (objectMoverRequested = flag);

export const getPlacingItemId = () => itemIdInPlacing;

export const setPlacingItemId = (id: number) => (itemIdInPlacing = id);

export const cancelRoomObjectPlacement = () => {
    if (getPlacingItemId() === -1) return;

    GetRoomEngine().cancelRoomObjectPlacement();

    setPlacingItemId(-1);
    setObjectMoverRequested(false);
};

/** The room engine holds the object: only then does the inventory make way for it. */
const startPlacing = (id: number) => {
    setPlacingItemId(id);
    setObjectMoverRequested(true);
    CreateLinkEvent('inventory/hide');
};

/** The server has this long to take a placed object out of the inventory; after that it refused the spot. */
export const PLACEMENT_ANSWER_MS = 1500;

/**
 * An object was put down. A spot outside the room brings the inventory back at once (`onReturn`); inside the room it
 * comes back when the server did not take the object out of the inventory, so a refused spot no longer leaves it closed.
 */
export const settlePlacement = (placedInRoom: boolean, onReturn: () => void) => {
    if (!isObjectMoverRequested()) return;

    const placedId = getPlacingItemId();
    const giveBack = () => {
        if (isObjectMoverRequested() || getPlacingItemId() !== placedId) return;

        setPlacingItemId(-1);
        onReturn();
    };

    setObjectMoverRequested(false);

    if (placedInRoom) window.setTimeout(giveBack, PLACEMENT_ANSWER_MS);
    else giveBack();
};

export const attemptPetPlacement = (petItem: IPetItem) => {
    const petData = petItem.petData;

    if (!petData) return false;

    const session = GetRoomSessionManager().getSession(1);

    if (!session || IsPlayTestRestricted(session)) return false;

    if (!session.isRoomOwner) {
        if (session.allowPets) SendMessageComposer(new PetPlaceComposer(petData.id, 0, 0));

        return session.allowPets;
    }

    // A monster plant previews at its own growth stage instead of fully grown.
    const posture = petData.typeId === PetType.MONSTERPLANT ? (petData.level >= 7 ? 'std' : `grw${petData.level}`) : null;

    if (
        GetRoomEngine().processRoomObjectPlacement(
            RoomObjectPlacementSource.INVENTORY,
            -petData.id,
            RoomObjectCategory.UNIT,
            RoomObjectType.PET,
            petData.figureData.figuredata,
            null,
            -1,
            -1,
            posture
        )
    ) {
        startPlacing(petData.id);

        return true;
    }

    return false;
};

/** Places one of a stack: the one shown (`shown`, a photo looked at) when it is free, else the last free one. */
export const attemptItemPlacement = (groupItem: GroupItem, flag: boolean = false, shown: FurnitureItem | null = null) => {
    if (!groupItem?.getUnlockedCount()) return false;

    // Playtest: nothing is placed from the inventory (the hotel's own rule beyond AIR), as the server refuses it.
    if (IsPlayTestRestricted(GetRoomSessionManager().getSession(-1))) return false;

    // The last item may be locked (the recycler holds the one dragged onto it): place one that is free.
    const item = shown && !shown.locked ? shown : groupItem.getLastUnlockedItem();

    if (!item) return false;

    if (item.category === FurniCategory.FLOOR || item.category === FurniCategory.WALL_PAPER || item.category === FurniCategory.LANDSCAPE) {
        if (flag) return false;

        SendMessageComposer(new FurniturePlacePaintComposer(item.id));

        return false;
    } else {
        let category = 0;
        let isMoving = false;

        if (item.isWallItem) category = RoomObjectCategory.WALL;
        else category = RoomObjectCategory.FLOOR;

        if (item.category === FurniCategory.POSTER) {
            // or external image from furnidata
            isMoving = GetRoomEngine().processRoomObjectPlacement(
                RoomObjectPlacementSource.INVENTORY,
                item.id,
                category,
                item.type,
                item.stuffData.getLegacyString()
            );
        } else {
            isMoving = GetRoomEngine().processRoomObjectPlacement(
                RoomObjectPlacementSource.INVENTORY,
                item.id,
                category,
                item.type,
                item.extra.toString(),
                item.stuffData
            );
        }

        if (isMoving) {
            startPlacing(item.ref);
        }

        return isMoving;
    }
};

export const attemptBotPlacement = (botItem: IBotItem) => {
    const botData = botItem.botData;

    if (!botData) return false;

    const session = GetRoomSessionManager().getSession(1);

    if (!session?.isRoomOwner || IsPlayTestRestricted(session)) return false;

    if (
        GetRoomEngine().processRoomObjectPlacement(
            RoomObjectPlacementSource.INVENTORY,
            -botData.id,
            RoomObjectCategory.UNIT,
            RoomObjectType.RENTABLE_BOT,
            botData.figure
        )
    ) {
        startPlacing(botData.id);

        return true;
    }

    return false;
};

/** The emulator deletes at most this many of one furni per request and refuses a larger amount (RequestInventoryItemsDelete). */
export const INVENTORY_DELETE_MAX_AMOUNT = 1000;

/** How many of a stack the delete window may offer. */
export const getDeletableAmount = (amount: number): number => Math.max(1, Math.min(Math.floor(amount) || 1, INVENTORY_DELETE_MAX_AMOUNT));
