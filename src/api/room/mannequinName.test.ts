import { describe, expect, it } from 'vitest';
import { getSavableMannequinName } from './mannequinName';

describe('getSavableMannequinName', () => {
    it('keeps a name the emulator stores, without colons and outer spaces', () => {
        expect(getSavableMannequinName('  Shop:girl ')).toBe('Shopgirl');
    });

    it('refuses names the emulator drops', () => {
        expect(getSavableMannequinName(null)).toBeNull();
        expect(getSavableMannequinName('a:b')).toBeNull();
        expect(getSavableMannequinName('x'.repeat(16))).toBeNull();
        expect(getSavableMannequinName('x'.repeat(15))).toBe('x'.repeat(15));
    });
});
