import { describe, expect, it } from 'vitest';
import { isBlankGroupName, isGroupDescriptionTooLong, isGroupNameTooLong } from './GroupIdentityLimits';

describe('GroupIdentityLimits', () => {
    it('treats a name of only spaces as blank, as the emulator does', () => {
        expect(isBlankGroupName('   ')).toBe(true);
        expect(isBlankGroupName(null)).toBe(true);
        expect(isBlankGroupName(' a ')).toBe(false);
    });

    it('stops at 29 name and 254 description characters', () => {
        expect(isGroupNameTooLong('x'.repeat(29))).toBe(false);
        expect(isGroupNameTooLong('x'.repeat(30))).toBe(true);
        expect(isGroupDescriptionTooLong('x'.repeat(254))).toBe(false);
        expect(isGroupDescriptionTooLong('x'.repeat(255))).toBe(true);
    });
});
