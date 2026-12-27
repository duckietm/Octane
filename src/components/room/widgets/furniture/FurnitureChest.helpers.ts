import { GetRoomEngine, GetSessionDataManager, RoomObjectCategory, RoomObjectVariable } from '@octane/renderer';
import { GetConfigurationValue, GetRoomSession, LocalizeText, localizeWithFallback, readWiredChestStuffData } from '../../../../api';
import { type ChestFurniGroup, chestFurniDisplayName } from './chestFurniGrouping';
import '../../../../css/room/FurniWindowsCAir.css';

/** The wired chest window's limits and costs, and how it names furni and reads the chest from the room engine. */

export const CREDITS = -1;
export const NON_DIGITS = /\D/g;
/** Coin chests stop at 100000 capacity and furni chests at 10000. */
export const COIN_MAX_CAPACITY = 100_000;
export const FURNI_MAX_CAPACITY = 10_000;

interface ChestInfoLine {
    key: string;
    fallback: string;
}

export interface ChestInfoTexts {
    title: ChestInfoLine;
    description: ChestInfoLine;
    rules: ChestInfoLine[];
}

const infoTexts = (group: string, title: string, description: string, rules: string[]): ChestInfoTexts => ({
    title: { key: `wiredchests.${group}.title`, fallback: title },
    description: { key: `wiredchests.${group}.desc`, fallback: description },
    rules: rules.map((rule, index) => ({ key: `wiredchests.${group}.rule_${index + 1}`, fallback: `<b>${index + 1}.</b> ${rule}` }))
});

export const LOCK_INFO = infoTexts('lock_info', 'About locking', 'Locking is a safety mechanism for Wired Chests:', [
    'Wired cannot use a locked chest.',
    'Nobody with <u><a href="event:wiredmenu/open/settings">permission to edit</a></u> Wired can deposit into or withdraw from a locked chest, <b>except</b> its owner.',
    'A chest can lock itself when its owner leaves the room. Use this for games that need supervision.',
    'A chest that locked itself has to be unlocked by hand when its owner comes back.',
    'The <u><a href="event:wiredmenu/open/chests">Wired menu</a></u> locks or unlocks all your chests in the room at once.',
    'The room owner and the chest owner can lock a chest. Only the chest owner can unlock it.',
    'A chest is locked when it is placed in a room.'
]);
export const CAPACITY_INFO = infoTexts('capacity_info', 'About capacity', 'The capacity is how many items a chest can hold:', [
    'Furni that Wired puts in above the capacity goes back to the inventory of the chest owner.',
    'Credits above the capacity go to the earnings window.',
    'The maximum capacity can be upgraded.',
    'With a capacity of 0 everything goes straight to your inventory and earnings.'
]);
export const FURNI_SEARCH_THRESHOLD = 31;
const COST_CREDITS = 10;
const COST_DIAMONDS = 10;

export const furniName = (baseItemId: number, wallItem = false): string => {
    const data = wallItem ? GetSessionDataManager().getWallItemData(baseItemId) : GetSessionDataManager().getFloorItemData(baseItemId);
    return data?.name || `#${baseItemId}`;
};

export const groupLabel = (group: ChestFurniGroup): string =>
    chestFurniDisplayName(
        group,
        LocalizeText,
        (id) => furniName(id, false),
        (id) => furniName(id, true)
    );

/** AIR onUpgradeChestResult: what the notification after a capacity purchase says. */
export const chestUpgradeResultText = (successful: boolean, resultCode: number): string =>
    successful
        ? localizeWithFallback('wiredchests.upgrade.result.success', 'The capacity of the chest has been upgraded.')
        : localizeWithFallback(
              'wiredchests.upgrade.result.error',
              'The chest could not be upgraded: %reason%',
              ['reason'],
              [localizeWithFallback(`wiredchests.upgrade.result.error.${resultCode}`, `Error ${resultCode}`)]
          );

export const configNumber = (key: string): number | null => {
    const value = GetConfigurationValue<number>(key, null);

    return typeof value === 'number' && Number.isFinite(value) ? value : null;
};

/** What one capacity upgrade costs; the server charges its own setting of the same name. */
export const chestUpgradeCost = (): { credits: number; diamonds: number } => ({
    credits: Math.max(0, configNumber('wired.chests.upgrade_cost_credits') ?? COST_CREDITS),
    diamonds: Math.max(0, configNumber('wired.chests.upgrade_cost_diamonds') ?? COST_DIAMONDS)
});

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
        className: (typeId > 0 && GetSessionDataManager().getFloorItemData(typeId)?.className) || ''
    };
};
