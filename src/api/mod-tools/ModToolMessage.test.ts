import { describe, expect, it } from 'vitest';
import { isBlankModMessage } from './ModToolMessage';

describe('isBlankModMessage', () => {
    it('counts only spaces as no message, as the server does', () => {
        expect(isBlankModMessage('')).toBe(true);
        expect(isBlankModMessage('   \n ')).toBe(true);
        expect(isBlankModMessage(' hi ')).toBe(false);
    });
});
