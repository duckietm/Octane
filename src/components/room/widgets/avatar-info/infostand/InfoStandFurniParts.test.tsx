import { describe, expect, it } from 'vitest';
import { formatPlantDuration, getValidRoomObjectDirection } from './InfoStandFurniParts';

const furni = (direction: number, allowed: number[] | null, type = 'furni') => ({
    type,
    getDirection: () => ({ x: direction }),
    model: { getValue: (key: string) => (key === (type === 'monster_plant' ? 'pet_allowed_directions' : 'furniture_allowed_directions') ? allowed : null) }
});

describe('the furni infostand helpers', () => {
    it('shows a plant\'s age in its two largest units', () => {
        expect(formatPlantDuration(3 * 3600 + 25 * 60 + 9)).toBe('3h 25m');
        expect(formatPlantDuration(125)).toBe('2m 5s');
        expect(formatPlantDuration(-4)).toBe('0s');
    });

    it('turns to the next or previous allowed direction, wrapping around', () => {
        expect(getValidRoomObjectDirection(furni(90, [0, 90, 180, 270]), true)).toBe(180);
        expect(getValidRoomObjectDirection(furni(0, [0, 90, 180, 270]), false)).toBe(270);
        expect(getValidRoomObjectDirection(furni(270, [0, 90, 180, 270]), true)).toBe(0);
    });

    it('starts from the nearest allowed direction when the furni stands in another one', () => {
        expect(getValidRoomObjectDirection(furni(45, [0, 90]), true)).toBe(0);
    });

    it('reads a monster plant\'s own directions, and keeps the direction without a list', () => {
        expect(getValidRoomObjectDirection(furni(2, [2, 4], 'monster_plant'), true)).toBe(4);
        expect(getValidRoomObjectDirection(furni(135, null), true)).toBe(135);
        expect(getValidRoomObjectDirection(null, true)).toBe(0);
    });
});
