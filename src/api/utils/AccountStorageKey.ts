/**
 * Values a player chose (soundboard favourites and mutes, YouTube history and playlist) belong to that account. They
 * were kept under one key for every account on the browser, so the next player saw the last player's; they are now
 * kept as `key#<user id>`, like the client's other account values.
 */
export const accountStorageKey = (key: string, accountId: number): string => `${key}#${accountId}`;

/** Removes a value an older client kept for every account at once. */
export const dropSharedStorageKey = (key: string): void => {
    try {
        window.localStorage.removeItem(key);
    } catch {
        // storage blocked: nothing to remove
    }
};
