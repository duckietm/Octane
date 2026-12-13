// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({ values: {} as Record<string, unknown> }));

vi.mock('../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    GetConfigurationValue: (key: string, fallback: unknown) => (key in config.values ? config.values[key] : fallback)
}));

const {
    applyLocaleSelection,
    CHAT_TRANSLATION_SETTINGS_KEY,
    getDefaultLoginImages,
    getLoginLocales,
    normalizeLanguageCode,
    readCachedLocale,
    resolveAuthApiUrl,
    resolveLoginLocale
} = await import('./loginLocale');

afterEach(() => {
    config.values = {};
    localStorage.clear();
});

describe("the login screen's languages", () => {
    it('normalises a language code to lower-case language and upper-case region', () => {
        expect(normalizeLanguageCode('NL')).toBe('nl');
        expect(normalizeLanguageCode('pt_br')).toBe('pt-BR');
        expect(normalizeLanguageCode('')).toBe('');
    });

    it('offers the languages the hotel lists, or all of them', () => {
        expect(getLoginLocales().length).toBe(8);

        config.values['login.locales'] = ['nl', 'de'];
        expect(getLoginLocales().map((locale) => locale.code)).toEqual(['nl', 'de']);

        config.values['login.locales'] = ['xx'];
        expect(getLoginLocales().length).toBe(8);
    });

    it('matches a browser language by its base and falls back to the first offered one', () => {
        expect(resolveLoginLocale('nl-BE').code).toBe('nl');
        expect(resolveLoginLocale('fr').code).toBe('fr');
        expect(resolveLoginLocale('ja-JP').code).toBe('it');
    });

    it('remembers the chosen language with the chat translation settings, keeping what was there', () => {
        localStorage.setItem(CHAT_TRANSLATION_SETTINGS_KEY, JSON.stringify({ enabled: true, incomingTargetLanguage: 'en' }));

        applyLocaleSelection(resolveLoginLocale('de'));

        expect(JSON.parse(localStorage.getItem(CHAT_TRANSLATION_SETTINGS_KEY))).toEqual({
            enabled: true,
            incomingTargetLanguage: 'en',
            outgoingTargetLanguage: 'de',
            uiTextLanguage: 'de'
        });
        expect(readCachedLocale().code).toBe('de');
    });
});

describe('the login configuration', () => {
    it('uses the configured auth url, else the path under api.url', () => {
        config.values['login.forgot.endpoint'] = 'https://hotel.example/forgot';
        expect(resolveAuthApiUrl('login.forgot.endpoint', '/api/auth/forgot', '/api/auth/login')).toEqual({
            url: 'https://hotel.example/forgot',
            source: 'login.forgot.endpoint'
        });

        config.values = { 'api.url': 'https://api.example/' };
        expect(resolveAuthApiUrl('login.forgot.endpoint', '/api/auth/forgot', '/api/auth/login')?.url).toBe('https://api.example/api/auth/forgot');
    });

    it('builds the reception images under images.url, or only the colour without it', () => {
        expect(getDefaultLoginImages()).toEqual({ 'background.colour': '#6eadc8' });

        config.values['images.url'] = 'https://img.example/';
        expect(getDefaultLoginImages().drape).toBe('https://img.example/reception/drape.png');
    });
});
