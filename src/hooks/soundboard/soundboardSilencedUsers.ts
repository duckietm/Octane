import { accountStorageKey, dropSharedStorageKey } from '../../api/utils/AccountStorageKey';

const STORAGE_KEY = 'octane.soundboard.silenced';
const MAX_SILENCED = 200;

export const normalizeSilencedUserIds = (input: unknown): number[] => {
    if (!Array.isArray(input)) return [];

    const ids: number[] = [];

    for (const value of input) {
        if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || ids.includes(value)) continue;

        ids.push(value);
        if (ids.length >= MAX_SILENCED) break;
    }

    return ids;
};

export const addSilencedUserId = (ids: number[], userId: number): number[] => normalizeSilencedUserIds([...ids, userId]);

/** The players this account muted (`accountId` 0: nobody is signed in yet, nothing is read). */
export const loadSilencedUserIds = (accountId: number): number[] => {
    dropSharedStorageKey(STORAGE_KEY);

    if (!(accountId > 0)) return [];

    try {
        return normalizeSilencedUserIds(JSON.parse(window.localStorage.getItem(accountStorageKey(STORAGE_KEY, accountId)) ?? '[]'));
    } catch {
        return [];
    }
};

export const saveSilencedUserIds = (ids: number[], accountId: number): void => {
    if (!(accountId > 0)) return;

    try {
        window.localStorage.setItem(accountStorageKey(STORAGE_KEY, accountId), JSON.stringify(ids));
    } catch {
        // Storage can be unavailable (private mode, blocked site data); the choice then lasts the session.
    }
};

export const removeSilencedUserId = (ids: number[], userId: number): number[] => ids.filter((id) => id !== userId);

const NAMES_STORAGE_KEY = 'octane.soundboard.silenced.names';

/** The names the player saw when muting someone, so the list can say who they are; only names of muted ids are kept. */
export const normalizeSilencedUserNames = (input: unknown, ids: number[]): Record<number, string> => {
    const names: Record<number, string> = {};
    if (!input || typeof input !== 'object' || Array.isArray(input)) return names;

    for (const id of ids) {
        const value = (input as Record<string, unknown>)[String(id)];
        if (typeof value === 'string' && value.trim()) names[id] = value.trim().slice(0, 64);
    }

    return names;
};

export const loadSilencedUserNames = (ids: number[], accountId: number): Record<number, string> => {
    dropSharedStorageKey(NAMES_STORAGE_KEY);

    if (!(accountId > 0)) return {};

    try {
        return normalizeSilencedUserNames(JSON.parse(window.localStorage.getItem(accountStorageKey(NAMES_STORAGE_KEY, accountId)) ?? '{}'), ids);
    } catch {
        return {};
    }
};

export const saveSilencedUserNames = (names: Record<number, string>, accountId: number): void => {
    if (!(accountId > 0)) return;

    try {
        window.localStorage.setItem(accountStorageKey(NAMES_STORAGE_KEY, accountId), JSON.stringify(names));
    } catch {
        // Same as the ids: without storage the names last the session.
    }
};
