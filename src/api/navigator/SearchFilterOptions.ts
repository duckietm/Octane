import { LocalizeText } from '../utils/LocalizeText';
import { localizeWithFallback } from '../utils/localizeWithFallback';
import type { INavigatorSearchFilter } from './INavigatorSearchFilter';

export const SearchFilterOptions: INavigatorSearchFilter[] = [
    {
        name: 'anything',
        query: null
    },
    {
        name: 'room.name',
        query: 'roomname'
    },
    {
        name: 'owner',
        query: 'owner'
    },
    {
        name: 'tag',
        query: 'tag'
    },
    {
        name: 'group',
        query: 'group'
    },
    // Ours: the server also searches room descriptions and running room promotions (desc: / promo:).
    {
        name: 'room.description',
        query: 'desc',
        fallback: 'Description'
    },
    {
        name: 'promotion',
        query: 'promo',
        fallback: 'Promotion'
    }
];

/** The name of a search filter as the drop menu and the search box show it. */
export const getSearchFilterLabel = (filter: INavigatorSearchFilter): string => {
    const key = 'navigator.filter.' + filter.name;

    return filter.fallback ? localizeWithFallback(key, filter.fallback) : LocalizeText(key);
};
