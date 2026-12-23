/**
 * The games live on the CMS: the client runs in an iframe of a CMS page, and that page shows its games overlay over it.
 * The two talk through `postMessage`; these are the message types and the small rules around them, kept pure so they
 * can be tested without a window.
 *
 * Client -> CMS: hello (sent once to `'*'`, carries nothing), toggle / open / close (sent only to the CMS origin
 * learnt from `available`). CMS -> client: available (the overlay exists), state (whether it is open).
 */
export const CMS_GAMES_HELLO = 'octane:games-hello';
export const CMS_GAMES_AVAILABLE = 'octane:games-available';
export const CMS_GAMES_STATE = 'octane:games-state';
export const CMS_GAMES_TOGGLE = 'octane:games-toggle';
export const CMS_GAMES_OPEN = 'octane:games-open';
export const CMS_GAMES_CLOSE = 'octane:games-close';

/** The links the toolbar, the hotel view and the friend bar fire. */
export const CMS_GAMES_LINK_PREFIX = 'games/';

export type CmsGamesCommand = typeof CMS_GAMES_TOGGLE | typeof CMS_GAMES_OPEN | typeof CMS_GAMES_CLOSE;

export type CmsGamesIncoming = { type: typeof CMS_GAMES_AVAILABLE } | { type: typeof CMS_GAMES_STATE; open: boolean };

/** `games/toggle`, `games/show` and `games/hide` as the message the CMS understands; anything else is null. */
export const getCmsGamesCommand = (link: string): CmsGamesCommand | null => {
    if (!link.startsWith(CMS_GAMES_LINK_PREFIX)) return null;

    switch (link.slice(CMS_GAMES_LINK_PREFIX.length).split('/')[0]) {
        case 'toggle':
            return CMS_GAMES_TOGGLE;
        case 'show':
            return CMS_GAMES_OPEN;
        case 'hide':
            return CMS_GAMES_CLOSE;
        default:
            return null;
    }
};

/** A message from the CMS page, or null when the data is not one of ours. */
export const readCmsGamesMessage = (data: unknown): CmsGamesIncoming | null => {
    if (!data || typeof data !== 'object') return null;

    const message = data as { type?: unknown; open?: unknown };

    if (message.type === CMS_GAMES_AVAILABLE) return { type: CMS_GAMES_AVAILABLE };

    if (message.type === CMS_GAMES_STATE && typeof message.open === 'boolean') return { type: CMS_GAMES_STATE, open: message.open };

    return null;
};

/**
 * The origin a CMS message came from, when it can be used as a `postMessage` target: an http(s) origin. An opaque
 * origin (`'null'`, a sandboxed page) or anything else is null, so the client never posts to `'*'` after the hello.
 */
export const getCmsGamesOrigin = (origin: string): string | null => {
    try {
        const url = new URL(origin);

        if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

        return url.origin === origin ? origin : null;
    } catch {
        return null;
    }
};

/**
 * The page `game.center.url` names, resolved against the client's address, for opening in a new tab when no CMS overlay
 * announced itself. Only http(s); an empty or other value is null.
 */
export const resolveCmsGamesUrl = (url: string | null | undefined, base: string): string | null => {
    const value = typeof url === 'string' ? url.trim() : '';

    if (!value) return null;

    try {
        const resolved = new URL(value, base);

        return resolved.protocol === 'http:' || resolved.protocol === 'https:' ? resolved.href : null;
    } catch {
        return null;
    }
};
