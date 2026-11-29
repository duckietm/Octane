/**
 * The UI language a page that frames the client asks for in its address (`?lang=<code>`, as AtomCMS's game page
 * does). The code is kept only when it is one of the languages the client has UI texts for; it is then written
 * where the translation settings keep the chosen language (`chatTranslationSettings.uiTextLanguage`, the same shape
 * LoginView's language picker writes), so the store picks it up when it mounts.
 */

const SETTINGS_KEY = 'chatTranslationSettings';

/** The UI text languages of the client (`TEXT_TRANSLATION_LOCALES` in useTranslation). */
const UI_TEXT_LANGUAGES = ['en', 'it', 'nl', 'de', 'fr', 'es', 'ar', 'tr'];

const CODE_SHAPE = /^([a-z]{2})(?:[-_][a-z0-9]{2,8})?$/i;

/** The supported language a code names (`nl`, `NL`, `nl-BE`, `nl_NL` → `nl`), or null. */
export const resolveUiLanguageCode = (value: string | null | undefined): string | null => {
    const match = CODE_SHAPE.exec((value ?? '').trim());

    if (!match) return null;

    const base = match[1].toLowerCase();

    return UI_TEXT_LANGUAGES.includes(base) ? base : null;
};

/** The translation settings with this UI language, every other field kept. */
export const withUiTextLanguage = (previous: unknown, code: string): Record<string, unknown> => {
    const settings = previous && typeof previous === 'object' && !Array.isArray(previous) ? (previous as Record<string, unknown>) : {};

    return {
        enabled: settings.enabled ?? false,
        incomingTargetLanguage: settings.incomingTargetLanguage || code,
        outgoingTargetLanguage: settings.outgoingTargetLanguage || code,
        ...settings,
        uiTextLanguage: code
    };
};

const defaultStorage = (): Storage | null => {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
};

/**
 * Stores the language `?lang=` names, when it is a supported one, and returns it; an unknown code changes nothing.
 * Taking the parameter out of the address is left to the caller, with the other one-shot parameters.
 */
export const applyUiLanguageFromSearch = (search: URLSearchParams, storage: Storage | null = defaultStorage()): string | null => {
    const code = resolveUiLanguageCode(search.get('lang'));

    if (!code || !storage) return null;

    try {
        let previous: unknown = null;

        try {
            previous = JSON.parse(storage.getItem(SETTINGS_KEY) || 'null');
        } catch {}

        storage.setItem(SETTINGS_KEY, JSON.stringify(withUiTextLanguage(previous, code)));

        return code;
    } catch {
        return null;
    }
};
