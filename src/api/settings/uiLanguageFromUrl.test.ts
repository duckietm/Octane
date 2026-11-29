import { describe, expect, it } from 'vitest';
import { applyUiLanguageFromSearch, resolveUiLanguageCode, withUiTextLanguage } from './uiLanguageFromUrl';

const memoryStorage = (initial: Record<string, string> = {}) => {
    const values = new Map(Object.entries(initial));

    return {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => void values.set(key, value),
        values
    } as unknown as Storage & { values: Map<string, string> };
};

describe('resolveUiLanguageCode', () => {
    it('keeps the supported languages, in any case and with a region', () => {
        expect(resolveUiLanguageCode('nl')).toBe('nl');
        expect(resolveUiLanguageCode('IT')).toBe('it');
        expect(resolveUiLanguageCode('de-AT')).toBe('de');
        expect(resolveUiLanguageCode(' tr_TR ')).toBe('tr');
    });

    it('ignores unknown, empty and malformed codes', () => {
        expect(resolveUiLanguageCode('pt')).toBeNull();
        expect(resolveUiLanguageCode('')).toBeNull();
        expect(resolveUiLanguageCode(null)).toBeNull();
        expect(resolveUiLanguageCode('english')).toBeNull();
        expect(resolveUiLanguageCode('nl"><script>')).toBeNull();
    });
});

describe('withUiTextLanguage', () => {
    it('fills the defaults LoginView writes when nothing was stored', () => {
        expect(withUiTextLanguage(null, 'fr')).toEqual({ enabled: false, incomingTargetLanguage: 'fr', outgoingTargetLanguage: 'fr', uiTextLanguage: 'fr' });
    });

    it('keeps every other stored field', () => {
        expect(withUiTextLanguage({ enabled: true, incomingTargetLanguage: 'en', outgoingTargetLanguage: 'it', uiTextLanguage: 'en', extra: 1 }, 'es')).toEqual(
            {
                enabled: true,
                incomingTargetLanguage: 'en',
                outgoingTargetLanguage: 'it',
                uiTextLanguage: 'es',
                extra: 1
            }
        );
    });
});

describe('applyUiLanguageFromSearch', () => {
    it('stores a supported language', () => {
        const storage = memoryStorage({ chatTranslationSettings: JSON.stringify({ enabled: true, uiTextLanguage: 'en' }) });

        expect(applyUiLanguageFromSearch(new URLSearchParams('?sso=x&lang=nl'), storage)).toBe('nl');
        expect(JSON.parse(storage.values.get('chatTranslationSettings') ?? '{}')).toMatchObject({ enabled: true, uiTextLanguage: 'nl' });
    });

    it('changes nothing for an unknown code or no code', () => {
        const storage = memoryStorage({ chatTranslationSettings: '{"uiTextLanguage":"en"}' });

        expect(applyUiLanguageFromSearch(new URLSearchParams('?lang=xx'), storage)).toBeNull();
        expect(applyUiLanguageFromSearch(new URLSearchParams('?room=3'), storage)).toBeNull();
        expect(storage.values.get('chatTranslationSettings')).toBe('{"uiTextLanguage":"en"}');
    });

    it('replaces unreadable stored settings and survives a storage that throws', () => {
        const storage = memoryStorage({ chatTranslationSettings: '{broken' });

        expect(applyUiLanguageFromSearch(new URLSearchParams('?lang=ar'), storage)).toBe('ar');
        expect(JSON.parse(storage.values.get('chatTranslationSettings') ?? '{}').uiTextLanguage).toBe('ar');

        const blocked = {
            getItem: () => {
                throw new Error('blocked');
            },
            setItem: () => {
                throw new Error('blocked');
            }
        } as unknown as Storage;

        expect(applyUiLanguageFromSearch(new URLSearchParams('?lang=de'), blocked)).toBeNull();
        expect(applyUiLanguageFromSearch(new URLSearchParams('?lang=de'), null)).toBeNull();
    });
});
