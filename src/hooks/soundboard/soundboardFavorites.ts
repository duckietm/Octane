import { accountStorageKey, dropSharedStorageKey } from '../../api/utils/AccountStorageKey';

const STORAGE_KEY = 'octane.soundboard.favorites';
const MAX_FAVORITES = 100;

export const normalizeFavoriteIds = (input: unknown): number[] => {
    if (!Array.isArray(input)) return [];

    const ids: number[] = [];

    for (const value of input) {
        if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || ids.includes(value)) continue;

        ids.push(value);
        if (ids.length >= MAX_FAVORITES) break;
    }

    return ids;
};

export const toggleFavoriteId = (ids: number[], soundId: number): number[] =>
    ids.includes(soundId) ? ids.filter((id) => id !== soundId) : normalizeFavoriteIds([...ids, soundId]);

/** This account's favourite pads (`accountId` 0: nobody is signed in yet, nothing is read). */
export const loadFavoriteIds = (accountId: number): number[] => {
    dropSharedStorageKey(STORAGE_KEY);

    if (!(accountId > 0)) return [];

    try {
        return normalizeFavoriteIds(JSON.parse(window.localStorage.getItem(accountStorageKey(STORAGE_KEY, accountId)) ?? '[]'));
    } catch {
        return [];
    }
};

export const saveFavoriteIds = (ids: number[], accountId: number): void => {
    if (!(accountId > 0)) return;

    try {
        window.localStorage.setItem(accountStorageKey(STORAGE_KEY, accountId), JSON.stringify(ids));
    } catch {
        // Storage can be unavailable (private mode, blocked site data); favourites then last the session.
    }
};
