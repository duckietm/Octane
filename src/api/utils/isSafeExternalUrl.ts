/**
 * Returns true only for plain web URLs (http/https). Used to gate URLs that
 * originate from user-controlled content before they are opened — never let a
 * `javascript:`, `data:`, `vbscript:`, `file:` … scheme reach `window.open`,
 * which would run in the opener's origin. A link carrying a user name or password
 * (`https://hotel.example@evil.example/`) is refused too: it shows one site and opens another.
 */
export const isSafeExternalUrl = (url: string): boolean => {
    if (!url || typeof url !== 'string') return false;

    try {
        const parsed = new URL(url.trim());

        if (parsed.username || parsed.password) return false;

        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
};
