import { AddLinkEventTracker, GetSessionDataManager, type ILinkEventTracker, type PrivateMarketplaceOfferData, RemoveLinkEventTracker } from '@octane/renderer';
import { type FC, useEffect, useState } from 'react';
import { GetImageIconUrlForProduct, localizeWithFallback, NotificationAlertType } from '../../../../api';
import { BaseButton, LayoutImage, Select, ToggleButton } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { SuggestInput } from '../../../../common/SuggestInput';
import {
    PRIVATE_OFFER_FRIEND_SUGGESTIONS,
    type PrivateOfferSort,
    privateOfferFriendNames,
    privateOfferItems,
    privateOfferTimeText,
    useFriends,
    useInventoryFurni,
    useNotificationActions,
    usePrivateMarketplace,
    usePurse,
    visiblePrivateOffers
} from '../../../../hooks';
import { OctaneCard } from '../../../../layout';

type PrivateMarketplaceTab = 'offers' | 'make';

const text = localizeWithFallback;

/** The furni's name from the furnidata, for the search and the row. */
const offerFurniName = (offer: PrivateMarketplaceOfferData): string => {
    const session = GetSessionDataManager();
    const data = offer.furniType === 2 ? session?.getWallItemData?.(offer.spriteId) : session?.getFloorItemData?.(offer.spriteId);

    return data?.name ?? '';
};

/**
 * Private marketplace offers (`marketplace-private/toggle`, behind `marketplace.private.enabled`): the offers other
 * players made to this one, each bought like a marketplace offer, and a form that offers one of the player's sellable
 * furni to one player for a price.
 */
export const PrivateMarketplaceView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [tab, setTab] = useState<PrivateMarketplaceTab>('offers');
    const [itemId, setItemId] = useState('');
    const [priceText, setPriceText] = useState('');
    const [recipient, setRecipient] = useState('');
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState<PrivateOfferSort>('newest');
    const { friends = [] } = useFriends('friends');
    const { showConfirm = null, simpleAlert = null } = useNotificationActions();
    const { getCurrencyAmount = null } = usePurse('getCurrencyAmount');
    const { groupItems = [], activate = null, deactivate = null } = useInventoryFurni('groupItems', 'activate', 'deactivate');
    const title = text('marketplace.private.title', 'Private offers');
    const alert = (message: string) => simpleAlert(message, NotificationAlertType.DEFAULT, null, null, title);
    const { enabled, offers, buy, buyingOfferId, make, posting } = usePrivateMarketplace(isVisible, alert, () => {
        setItemId('');
        setPriceText('');
        setRecipient('');
        simpleAlert(text('marketplace.private.posted', 'Your offer was sent.'), NotificationAlertType.DEFAULT, null, null, title);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prev) => !prev);
                        return;
                }
            },
            eventUrlPrefix: 'marketplace-private/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    // The furni list is loaded while the form is open, as when the inventory is.
    useEffect(() => {
        if (!isVisible || tab !== 'make' || !activate) return;

        const id = activate();

        return () => deactivate?.(id);
    }, [isVisible, tab, activate, deactivate]);

    if (!isVisible || !enabled) return null;

    const items = privateOfferItems(groupItems);
    const shownOffers = visiblePrivateOffers(offers, search, sort, offerFurniName);
    const friendNames = privateOfferFriendNames(
        (friends ?? []).map((friend) => friend?.name),
        recipient
    );
    const price = Number.parseInt(priceText, 10);
    const canPost = !posting && itemId !== '' && price > 0 && recipient.trim().length > 0;

    const askBuy = (offerId: number, offerPrice: number, sellerName: string) => {
        if (getCurrencyAmount && offerPrice > getCurrencyAmount(-1)) {
            alert(text('marketplace.private.buy.error.credits', 'You do not have enough credits to buy this.'));
            return;
        }

        showConfirm(
            text('marketplace.private.buy.confirm', 'Buy this item from %seller% for %price% credits?')
                .replace('%seller%', sellerName)
                .replace('%price%', String(offerPrice)),
            () => buy(offerId),
            null,
            null,
            null,
            title
        );
    };

    const post = () => {
        if (!canPost) return;

        make(Number(itemId), price, recipient);
    };

    return (
        <NativeTextTree>
            <OctaneCard className="octane-private-marketplace w-85 max-w-[calc(100vw-16px)] h-105" uniqueKey="marketplace-private">
                <OctaneCard.Header headerText={title} onCloseClick={() => setIsVisible(false)} />
                <OctaneCard.Tabs>
                    <ToggleButton className="octane-private-marketplace__tab" pressed={tab === 'offers'} onClick={() => setTab('offers')}>
                        {text('marketplace.private.tab.offers', 'For you')}
                    </ToggleButton>
                    <ToggleButton className="octane-private-marketplace__tab" pressed={tab === 'make'} onClick={() => setTab('make')}>
                        {text('marketplace.private.tab.make', 'Offer an item')}
                    </ToggleButton>
                </OctaneCard.Tabs>
                <OctaneCard.Content className="flex flex-col gap-2 overflow-auto p-2">
                    {tab === 'offers' && offers.length > 0 && (
                        <div className="flex gap-2">
                            <input
                                aria-label={text('marketplace.private.search', 'Search')}
                                autoComplete="off"
                                className="min-w-0 grow rounded border border-black/20 px-2 py-1"
                                maxLength={50}
                                placeholder={text('marketplace.private.search', 'Search')}
                                type="text"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                            />
                            <Select
                                aria-label={text('marketplace.private.sort', 'Sort')}
                                value={sort}
                                onChange={(event) => setSort(event.target.value as PrivateOfferSort)}
                            >
                                <option value="newest">{text('marketplace.private.sort.newest', 'Newest')}</option>
                                <option value="price_low">{text('marketplace.private.sort.price_low', 'Lowest price')}</option>
                                <option value="price_high">{text('marketplace.private.sort.price_high', 'Highest price')}</option>
                                <option value="ending">{text('marketplace.private.sort.ending', 'Ending soon')}</option>
                            </Select>
                        </div>
                    )}
                    {tab === 'offers' &&
                        (shownOffers.length ? (
                            <ul className="flex flex-col gap-1" aria-label={text('marketplace.private.tab.offers', 'For you')}>
                                {shownOffers.map((offer) => (
                                    <li key={offer.offerId} className="flex items-center gap-2 rounded border border-black/10 bg-white p-1">
                                        <LayoutImage
                                            className="h-10 w-10 shrink-0"
                                            imageUrl={GetImageIconUrlForProduct(offer.furniType === 2 ? 'i' : 's', offer.spriteId, '')}
                                        />
                                        <span className="flex min-w-0 grow flex-col">
                                            <span className="truncate font-bold">{offerFurniName(offer) || offer.sellerName}</span>
                                            {offerFurniName(offer) && (
                                                <span className="truncate">
                                                    {text('marketplace.private.from', 'From %seller%').replace('%seller%', offer.sellerName)}
                                                </span>
                                            )}
                                            <span>{text('marketplace.private.price', '%price% credits').replace('%price%', String(offer.price))}</span>
                                            <span className="text-black/50">{privateOfferTimeText(offer.minutesLeft)}</span>
                                        </span>
                                        <BaseButton
                                            className="octane-private-marketplace__buy"
                                            disabled={buyingOfferId >= 0}
                                            onClick={() => askBuy(offer.offerId, offer.price, offer.sellerName)}
                                        >
                                            {text('marketplace.private.buy', 'Buy')}
                                        </BaseButton>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <span className="p-2 text-center text-black/50">
                                {offers.length
                                    ? text('marketplace.private.none_found', 'No offer matches your search.')
                                    : text('marketplace.private.none', 'Nobody has made you a private offer.')}
                            </span>
                        ))}
                    {tab === 'make' && (
                        <div className="flex flex-col gap-2">
                            <span>{text('marketplace.private.make.info', 'Offer one of your items to one player. Only they can buy it.')}</span>
                            <Select
                                aria-label={text('marketplace.private.make.item', 'Item')}
                                value={itemId}
                                onChange={(event) => setItemId(event.target.value)}
                            >
                                <option value="">{text('marketplace.private.make.pick', 'Pick an item')}</option>
                                {items.map((group) => {
                                    const item = group.getLastItem();

                                    return (
                                        <option key={item.id} value={String(item.id)}>
                                            {group.getTotalCount() > 1 ? `${group.name} (${group.getTotalCount()})` : group.name}
                                        </option>
                                    );
                                })}
                            </Select>
                            <label className="flex flex-col gap-1">
                                <span>{text('marketplace.private.make.price', 'Price (credits)')}</span>
                                <input
                                    autoComplete="off"
                                    className="rounded border border-black/20 px-2 py-1"
                                    inputMode="numeric"
                                    type="text"
                                    value={priceText}
                                    onChange={(event) => setPriceText(event.target.value.replace(/\D/g, '').slice(0, 10))}
                                />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span>{text('marketplace.private.make.recipient', 'Player name')}</span>
                                <SuggestInput
                                    aria-label={text('marketplace.private.make.recipient', 'Player name')}
                                    className="rounded border border-black/20 px-2 py-1"
                                    maxItems={PRIVATE_OFFER_FRIEND_SUGGESTIONS}
                                    options={friendNames}
                                    value={recipient}
                                    onChange={(value) => setRecipient(value.slice(0, 32))}
                                />
                            </label>
                            <BaseButton className="octane-private-marketplace__post" disabled={!canPost} onClick={post}>
                                {text('marketplace.private.make.send', 'Send offer')}
                            </BaseButton>
                        </div>
                    )}
                </OctaneCard.Content>
            </OctaneCard>
        </NativeTextTree>
    );
};
