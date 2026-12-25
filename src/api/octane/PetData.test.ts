import { describe, expect, it } from 'vitest';
import { derivePetConfig } from './PetData';

describe('derivePetConfig', () => {
    it('derives a pet.types array indexed by id (gaps filled) and a pet.data map', () => {
        const derived = derivePetConfig([
            { id: 0, lib: 'dog', name: 'Dog', description: 'woof' },
            { id: 2, lib: 'croco', name: 'Crocodile' }
        ]);

        expect(derived).not.toBeNull();
        expect(derived!['pet.types']).toEqual(['dog', '', 'croco']);
        expect(derived!['pet.data']).toEqual({
            0: { name: 'Dog', description: 'woof' },
            2: { name: 'Crocodile', description: '' }
        });
    });

    it('returns null on empty or invalid input so the static pet.types config survives', () => {
        expect(derivePetConfig([])).toBeNull();
        expect(derivePetConfig(null as unknown as [])).toBeNull();
    });
});
