import {
    CatalogPageMessageEvent,
    CatalogPagesListEvent,
    type FrontPageItem,
    GetCatalogIndexComposer,
    GetCatalogPageComposer,
    type NodeData
} from '@octane/renderer';
import type { QueryClient, UseQueryResult } from '@tanstack/react-query';
import { useEffect } from 'react';
import {
    CatalogPage,
    CatalogType,
    GetFurnitureData,
    GetProductDataForLocalization,
    type ICatalogNode,
    type ICatalogPage,
    type IProduct,
    type IPurchasableOffer,
    Offer,
    PageLocalization,
    Product
} from '../../api';
import { awaitOctaneResponse, useOctaneQuery } from '../../api/octane-query';
import { buildCatalogNodeTree, normalizeCatalogType } from './useCatalog.helpers';

export const CATALOG_QUERY_ROOT = ['octane', 'catalog'] as const;
export const CATALOG_PAGE_TIMEOUT_MS = 10_000;
export const CATALOG_PAGE_STALE_MS = 30_000;

export const catalogIndexKey = (type: string) => [...CATALOG_QUERY_ROOT, 'index', type] as const;
export const catalogPageKey = (type: string, pageId: number) => [...CATALOG_QUERY_ROOT, 'page', type, pageId] as const;

export interface CatalogIndexData {
    rootNode: ICatalogNode;
    offersToNodes: Map<number, ICatalogNode[]>;
}

export interface CatalogPageData {
    page: ICatalogPage;
    frontPageItems: FrontPageItem[];
    offerId: number;
}

export interface OfferLookups {
    getProductData: typeof GetProductDataForLocalization;
    getFurnitureData: typeof GetFurnitureData;
}

interface ParserProduct {
    productType: string;
    furniClassId: number;
    extraParam: string;
    productCount: number;
    uniqueLimitedItem: boolean;
    uniqueLimitedSeriesSize: number;
    uniqueLimitedItemsLeft: number;
}

export interface ParserOffer {
    offerId: number;
    localizationId: string;
    rent: boolean;
    priceCredits: number;
    priceActivityPoints: number;
    priceActivityPointsType: number;
    giftable: boolean;
    clubLevel: number;
    products: ParserProduct[];
    bundlePurchaseAllowed: boolean;
    itemIds: string;
    haveOffer: boolean;
}

export interface ParserPage {
    pageId: number;
    catalogType: string;
    layoutCode: string;
    localization: { images: string[]; texts: string[] };
    offers: ParserOffer[];
    offerId: number;
    acceptSeasonCurrencyAsCredits: boolean;
    frontPageItems: FrontPageItem[];
}

const defaultLookups: OfferLookups = {
    getProductData: GetProductDataForLocalization,
    getFurnitureData: GetFurnitureData
};

/**
 * The layouts whose offer sells something that is not a product (a room event): such an offer carries no products,
 * and dropping it left the page with nothing to buy.
 */
const PRODUCTLESS_OFFER_LAYOUTS = ['roomads'];

export const buildPurchasableOffer = (
    offer: ParserOffer,
    lookups: OfferLookups = defaultLookups,
    allowNoProducts: boolean = false
): IPurchasableOffer | null => {
    const products: IProduct[] = [];
    const productData = lookups.getProductData(offer.localizationId);

    for (const product of offer.products) {
        const furnitureData = lookups.getFurnitureData(product.furniClassId, product.productType);

        products.push(
            new Product(
                product.productType,
                product.furniClassId,
                product.extraParam,
                product.productCount,
                productData,
                furnitureData,
                product.uniqueLimitedItem,
                product.uniqueLimitedSeriesSize,
                product.uniqueLimitedItemsLeft
            )
        );
    }

    if (!products.length && !allowNoProducts) return null;

    return new Offer(
        offer.offerId,
        offer.localizationId,
        offer.rent,
        offer.priceCredits,
        offer.priceActivityPoints,
        offer.priceActivityPointsType,
        offer.giftable,
        offer.clubLevel,
        products,
        offer.bundlePurchaseAllowed,
        offer.itemIds,
        offer.haveOffer
    );
};

export const isOfferAllowedInCatalogType = (offer: IPurchasableOffer, type: string): boolean => {
    if (type === CatalogType.NORMAL) return true;

    return offer.pricingModel !== Offer.PRICING_MODEL_BUNDLE && offer.pricingModel !== Offer.PRICING_MODEL_MULTI;
};

export const selectCatalogIndex = (parser: { root: NodeData }): CatalogIndexData => buildCatalogNodeTree(parser.root);

export const selectCatalogPage = (parser: ParserPage, type: string, lookups: OfferLookups = defaultLookups): CatalogPageData => {
    const offers: IPurchasableOffer[] = [];

    for (const parserOffer of parser.offers) {
        const offer = buildPurchasableOffer(parserOffer, lookups, PRODUCTLESS_OFFER_LAYOUTS.includes(parser.layoutCode));

        if (offer && isOfferAllowedInCatalogType(offer, type)) offers.push(offer);
    }

    const page = new CatalogPage(
        parser.pageId,
        parser.layoutCode,
        new PageLocalization(parser.localization.images.concat(), parser.localization.texts.concat()),
        offers,
        parser.acceptSeasonCurrencyAsCredits
    ) as ICatalogPage;

    return { page, frontPageItems: parser.frontPageItems ?? [], offerId: parser.offerId };
};

const indexQueryConfig = (type: string) => ({
    key: catalogIndexKey(type) as unknown as string[],
    request: () => new GetCatalogIndexComposer(type),
    parser: CatalogPagesListEvent,
    accept: (event: CatalogPagesListEvent) => normalizeCatalogType(event.getParser().catalogType) === type,
    select: (event: CatalogPagesListEvent) => selectCatalogIndex(event.getParser())
});

// One retry: the catalog is the main content of its window, and a request the server dropped left it empty or on
// the placeholder page until the window was reopened. A reply that lands after the wait gave up is still kept, by
// cacheLateCatalogIndex / cacheLateCatalogPage below.
const CATALOG_QUERY_RETRIES = 1;

export const useCatalogIndexQuery = (type: string, enabled: boolean): UseQueryResult<CatalogIndexData> =>
    useOctaneQuery<CatalogPagesListEvent, CatalogIndexData>({
        ...indexQueryConfig(type),
        enabled,
        staleTime: Infinity,
        retry: CATALOG_QUERY_RETRIES
    });

// The page last shown per catalog type. While the next page loads every caller
// gets this one, so a layout mounted mid-load sees the page its parent shows
// (keepPreviousData alone is per observer: a new observer would get nothing).
const lastShownPages = new Map<string, CatalogPageData>();

export const lastShownCatalogPage = (type: string): CatalogPageData | undefined => lastShownPages.get(type);

export const rememberShownCatalogPage = (type: string, data: CatalogPageData): void => {
    lastShownPages.set(type, data);
};

export const useCatalogPageQuery = (type: string, pageId: number, enabled: boolean): UseQueryResult<CatalogPageData> => {
    const query = useOctaneQuery<CatalogPageMessageEvent, CatalogPageData>({
        key: catalogPageKey(type, pageId) as unknown as string[],
        request: () => new GetCatalogPageComposer(pageId, -1, type),
        parser: CatalogPageMessageEvent,
        accept: (event) => {
            const parser = event.getParser();

            return parser.pageId === pageId && normalizeCatalogType(parser.catalogType) === type;
        },
        select: (event) => selectCatalogPage(event.getParser() as unknown as ParserPage, type),
        enabled: enabled && pageId > -1,
        staleTime: CATALOG_PAGE_STALE_MS,
        timeoutMs: CATALOG_PAGE_TIMEOUT_MS,
        placeholderData: () => lastShownCatalogPage(type),
        retry: CATALOG_QUERY_RETRIES
    });

    const shown = query.isPlaceholderData ? undefined : query.data;

    useEffect(() => {
        if (shown) rememberShownCatalogPage(type, shown);
    }, [type, shown]);

    return query;
};

/**
 * Keeps a catalog index the server sent while no request was waiting for it - a reply after the wait gave up, or one
 * the server pushed on its own - instead of losing it. While a request waits, its own listener stores the reply.
 */
export const cacheLateCatalogIndex = (client: QueryClient, parser: { catalogType: string; root: NodeData }): boolean => {
    const key = catalogIndexKey(normalizeCatalogType(parser.catalogType));

    if (client.getQueryState(key)?.fetchStatus === 'fetching') return false;

    client.setQueryData(key, selectCatalogIndex(parser));

    return true;
};

/** The same for a catalog page. */
export const cacheLateCatalogPage = (client: QueryClient, parser: ParserPage): boolean => {
    const type = normalizeCatalogType(parser.catalogType);
    const key = catalogPageKey(type, parser.pageId);

    if (client.getQueryState(key)?.fetchStatus === 'fetching') return false;

    client.setQueryData(key, selectCatalogPage(parser, type));

    return true;
};

// The store's actions run outside React; the effects hook binds the app's
// QueryClient here on mount so they can read and invalidate the cache.
let boundClient: QueryClient | null = null;

export const bindCatalogQueryClient = (client: QueryClient | null): void => {
    boundClient = client;
};

export const readCatalogIndex = (type: string): CatalogIndexData | undefined => boundClient?.getQueryData<CatalogIndexData>(catalogIndexKey(type));

/**
 * The offer with this id on a catalog page that is already loaded (any of pageIds), or null. Search results build their
 * offers from the furni data, which knows nothing of limited editions; a loaded page has the server's offer.
 */
export const readCachedCatalogOffer = (type: string, offerId: number, pageIds: number[]): IPurchasableOffer | null => {
    if (!boundClient || offerId < 0) return null;

    for (const pageId of pageIds) {
        const offer = boundClient.getQueryData<CatalogPageData>(catalogPageKey(type, pageId))?.page?.offers?.find((entry) => entry.offerId === offerId);

        if (offer) return offer;
    }

    return null;
};

export const invalidateCatalogIndex = (type: string): void => {
    boundClient?.invalidateQueries({ queryKey: catalogIndexKey(type) });
};

/** Every catalog type's index (normal, builders club, ...): a publish changes them all. */
export const invalidateAllCatalogIndexes = (): void => {
    boundClient?.invalidateQueries({ queryKey: [...CATALOG_QUERY_ROOT, 'index'] });
};

export const invalidateCatalogPage = (type: string, pageId: number): void => {
    boundClient?.invalidateQueries({ queryKey: catalogPageKey(type, pageId) });
};

export const invalidateCatalogPages = (): void => {
    boundClient?.invalidateQueries({ queryKey: [...CATALOG_QUERY_ROOT, 'page'] });
};

export const refetchCatalogPage = (type: string, pageId: number): void => {
    boundClient?.refetchQueries({ queryKey: catalogPageKey(type, pageId) });
};

export const prefetchCatalogIndex = (type: string): void => {
    boundClient?.prefetchQuery({
        queryKey: catalogIndexKey(type),
        queryFn: () => awaitOctaneResponse<CatalogPagesListEvent, CatalogIndexData>(indexQueryConfig(type)),
        staleTime: Infinity
    });
};

export const cloneCachedCatalogPages = (): void => {
    boundClient?.setQueriesData<CatalogPageData>({ queryKey: [...CATALOG_QUERY_ROOT, 'page'] }, (data) => {
        if (!data?.page) return data;

        const offers = data.page.offers.map((offer) => (offer?.clone ? offer.clone() : offer));
        const page = new CatalogPage(
            data.page.pageId,
            data.page.layoutCode,
            data.page.localization,
            offers,
            data.page.acceptSeasonCurrencyAsCredits,
            data.page.mode
        ) as ICatalogPage;

        return { ...data, page };
    });
};

export const dropCatalogCache = (): void => {
    boundClient?.removeQueries({ queryKey: CATALOG_QUERY_ROOT });
    lastShownPages.clear();
};
