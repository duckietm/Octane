import type { ItemDataStructure } from '@octane/renderer';
import { LocalizeText } from '../utils';
import { FurnitureItem } from './FurnitureItem';
import { createGroupItem, getTradeItemKey } from './FurnitureUtilities';
import type { GroupItem } from './GroupItem';
import { isPhotoItem } from './InventoryPhoto';
import { TradeState } from './TradeState';

/** AIR shows its two "is offering" texts with a colon; some languages put it in the text and some leave it out. */
const withColon = (text: string): string => (text.trimEnd().endsWith(':') ? text.trimEnd() : `${text}:`);

/** The title over the own offer: some languages' text already starts with "you". */
export const ownOfferTitle = (you: string, areOffering: string): { user: string; text: string } =>
    areOffering.toLocaleLowerCase().startsWith(`${you.toLocaleLowerCase()} `)
        ? { user: areOffering.slice(0, you.length), text: withColon(areOffering.slice(you.length + 1)) }
        : { user: you, text: withColon(areOffering) };

/** The title over the other side's offer. */
export const otherOfferText = (isOffering: string): string => withColon(isOffering);

/** AIR TradingView.updateActionState: the line above the buttons for each step of the trade. */
export const getTradeInfoText = (tradeState: number): string => {
    switch (tradeState) {
        case TradeState.TRADING_STATE_COUNTDOWN:
        case TradeState.TRADING_STATE_CONFIRMING:
            return LocalizeText('inventory.trading.info.confirm');
        case TradeState.TRADING_STATE_CONFIRMED:
            return LocalizeText('inventory.trading.info.waiting');
        default:
            return LocalizeText('inventory.trading.info.add');
    }
};

/** One item of a trade packet as a stack of its own, with the name, icon and data the inventory shows. */
export const tradeItemGroup = (data: ItemDataStructure): GroupItem => {
    const item = new FurnitureItem(data);
    const group = createGroupItem(item.type, item.category, item.stuffData, item.extra);

    group.push(item);

    return group;
};

/** The slot of the table an item belongs in. */
export const tradeItemStackKey = (data: ItemDataStructure): string => {
    const item = new FurnitureItem(data);

    return getTradeItemKey(item, isPhotoItem(item));
};
