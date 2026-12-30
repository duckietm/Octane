import { describe, expect, it } from 'vitest';
import { isCrikeyMotto } from './CrikeyMotto';

describe('isCrikeyMotto', () => {
    it('finds the word in any case and anywhere in the motto', () => {
        expect(isCrikeyMotto('crikey')).toBe(true);
        expect(isCrikeyMotto('Well, CRIKEY mate!')).toBe(true);
    });

    it('leaves every other motto alone', () => {
        expect(isCrikeyMotto('Octane')).toBe(false);
        expect(isCrikeyMotto('')).toBe(false);
        expect(isCrikeyMotto(null)).toBe(false);
        expect(isCrikeyMotto(undefined)).toBe(false);
    });
});
