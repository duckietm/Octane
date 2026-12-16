/** How long after its own search the mod tools take a user search answer. */
export const MOD_USER_SEARCH_ANSWER_MS = 10_000;

/** The name as the server searches it: without spaces, lower case, at most 15 characters. */
export const normalizeUserSearch = (name: string): string => (name ?? '').replace(/ /g, '').toLowerCase().slice(0, 15);

/**
 * Whether a user search answer is the mod tools' own. The answer names no request, and the friend list and the
 * housekeeping search the same way: only an answer soon after the mod tools' search, whose names start with what they
 * searched (the server matches name prefixes), is theirs.
 */
export const isModUserSearchAnswer = (names: readonly string[], query: string, sentAt: number, now: number): boolean => {
    if (!sentAt || now - sentAt >= MOD_USER_SEARCH_ANSWER_MS) return false;

    const prefix = normalizeUserSearch(query);

    if (!prefix) return false;

    return names.length === 0 || names.some((name) => (name ?? '').toLowerCase().startsWith(prefix));
};
