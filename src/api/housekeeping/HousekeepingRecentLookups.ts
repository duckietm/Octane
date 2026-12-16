/**
 * The users and rooms a staff member looked up belong to that account: they are kept as `key#<user id>` through
 * useAccountLocalStorage. One key for every account on the browser showed the next staff member the last one's lookups.
 */
export const RECENT_LOOKUPS_STORAGE_KEY = 'nitro.housekeeping.recent';
const MAX_ENTRIES = 8;

export interface RecentLookupEntry {
    kind: 'user' | 'room';
    id: number;
    label: string;
    at: number;
}

const isEntry = (value: unknown): value is RecentLookupEntry => {
    if (!value || typeof value !== 'object') return false;

    const obj = value as Record<string, unknown>;

    return (obj.kind === 'user' || obj.kind === 'room') && Number.isFinite(obj.id) && typeof obj.label === 'string' && Number.isFinite(obj.at);
};

/** What a stored value holds of real entries: anything else (an older format, a hand-edited value) is dropped. */
export const sanitizeRecentLookups = (value: unknown): RecentLookupEntry[] => (Array.isArray(value) ? value.filter(isEntry) : []);

/**
 * Push an entry to the front of the recent-lookups stack. Existing
 * entries with the same kind+id are deduped (so reopening the same
 * user doesn't bury fresher entries), and the list is trimmed to
 * MAX_ENTRIES. Pure for the in-memory transform — the persistence is
 * a side effect on top.
 */
export const pushRecentLookup = (current: RecentLookupEntry[], entry: RecentLookupEntry): RecentLookupEntry[] => {
    const filtered = current.filter((item) => !(item.kind === entry.kind && item.id === entry.id));
    const next = [entry, ...filtered].slice(0, MAX_ENTRIES);

    return next;
};

export const RECENT_LOOKUPS_LIMIT = MAX_ENTRIES;
