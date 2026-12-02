import {
    GetRoomEngine,
    GetSessionDataManager,
    RoomObjectCategory,
    RoomObjectVariable
} from '@octane/renderer';
import {
    GetConfigurationValue,
    GetRoomSession,
    LocalizeText,
    readWiredChestStuffData
} from '../../../../api';
import { ChestFurniGroup, chestFurniDisplayName } from './chestFurniGrouping';
import '../../../../css/room/FurniWindowsCAir.css';

/** The wired chest window's limits and costs, and how it names furni and reads the chest from the room engine. */

export const CREDITS = -1;
export const NON_DIGITS = /\D/g;
/** Matches the server's per-purchase cap. */
export const MAX_UPGRADES_PER_PURCHASE = 10;
/** Coin chests stop at 100000 capacity and furni chests at 10000. */
export const COIN_MAX_CAPACITY = 100_000;
export const FURNI_MAX_CAPACITY = 10_000;
export const LOCK_INFO_RULES = [1, 2, 3, 4, 5, 6, 7].map((n) => `wiredchests.lock_info.rule_${ n }`);
export const CAPACITY_INFO_RULES = [1, 2, 3, 4].map((n) => `wiredchests.capacity_info.rule_${ n }`);
export const FURNI_SEARCH_THRESHOLD = 31;
export const COST_CREDITS = 10;
export const COST_DIAMONDS = 10;

/** The lock and capacity rules carry markup in some texts; the phone card shows them as plain text. */
export const plainText = (text: string): string => text.replace(/<[^>]+>/g, '');

export const furniName = (baseItemId: number, wallItem = false): string => {
    const data = wallItem
        ? GetSessionDataManager().getWallItemData(baseItemId)
        : GetSessionDataManager().getFloorItemData(baseItemId);
    return data?.name || `#${baseItemId}`;
};

export const groupLabel = (group: ChestFurniGroup): string =>
    chestFurniDisplayName(
        group,
        LocalizeText,
        (id) => furniName(id, false),
        (id) => furniName(id, true),
    );

export const configNumber = (key: string): number | null => {
    const value = GetConfigurationValue<number>(key, null);

    return typeof value === 'number' && Number.isFinite(value) ? value : null;
};

/** The chest furni as the room engine holds it: stuff data map, owner and furni type. */
export const readChestObject = (chestId: number) => {
    const roomId = GetRoomSession()?.roomId ?? -1;
    const roomObject = chestId > 0 && roomId >= 0 ? GetRoomEngine().getRoomObject(roomId, chestId, RoomObjectCategory.FLOOR) : null;
    const model = roomObject?.model ?? null;
    const typeId = model?.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID) ?? 0;

    return {
        data: readWiredChestStuffData(model?.getValue<Record<string, string>>(RoomObjectVariable.FURNITURE_DATA)),
        ownerId: model?.getValue<number>(RoomObjectVariable.FURNITURE_OWNER_ID) ?? -1,
        typeId,
        className: (typeId > 0 && GetSessionDataManager().getFloorItemData(typeId)?.className) || '',
    };
};
