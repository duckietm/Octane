import { describe, expect, it } from 'vitest';
import {
    canEditFootballGate,
    DEFAULT_FEMALE_FOOTBALL_GATE_LOOK,
    DEFAULT_MALE_FOOTBALL_GATE_LOOK,
    getFootballGateLook,
    getFootballGatePartSets,
    getFootballGateSetTypes
} from './FootballGateLook';

describe('getFootballGateLook', () => {
    it('opens on the look the gate stored for the chosen gender', () => {
        expect(getFootballGateLook('M', 'ch-3109-92.lg-3116-82', 'ch-3112-1408')).toBe('ch-3109-92.lg-3116-82');
        expect(getFootballGateLook('F', 'ch-3109-92.lg-3116-82', 'ch-3112-1408')).toBe('ch-3112-1408');
    });

    it('opens on the native default when the gate has no look for that gender', () => {
        expect(getFootballGateLook('M', '', 'ch-3112-1408')).toBe(DEFAULT_MALE_FOOTBALL_GATE_LOOK);
        expect(getFootballGateLook('F', 'ch-3109-92', null)).toBe(DEFAULT_FEMALE_FOOTBALL_GATE_LOOK);
        expect(DEFAULT_MALE_FOOTBALL_GATE_LOOK).toBe('hd-99999-99999.lg-270-62');
        expect(DEFAULT_FEMALE_FOOTBALL_GATE_LOOK).toBe('hd-99999-99999.ch-630-62.lg-695-62');
    });
});

describe('canEditFootballGate', () => {
    it('lets the owner, any-room controllers and rights holders edit', () => {
        expect(canEditFootballGate(true, false, 0)).toBe(true);
        expect(canEditFootballGate(false, true, 0)).toBe(true);
        expect(canEditFootballGate(false, false, 1)).toBe(true);
    });

    it('refuses a visitor without rights', () => {
        expect(canEditFootballGate(false, false, 0)).toBe(false);
    });
});

describe('football gate clothes', () => {
    it('offers only football clothes by default, in the shirt, number, shorts and boots tabs', () => {
        const sets = getFootballGatePartSets(true, null);

        expect(Object.keys(sets ?? {})).toEqual(['ch', 'cp', 'lg', 'sh']);
        expect(sets?.ch.has(3111)).toBe(true);
        expect(sets?.ch.has(210)).toBe(false);
        expect(getFootballGateSetTypes(['ch', 'cp', 'cc', 'ca'], sets)).toEqual(['ch', 'cp']);
        expect(getFootballGateSetTypes(['lg', 'sh', 'wa'], sets)).toEqual(['lg', 'sh']);
    });

    it('keeps the default gate looks inside the lists, so the editor opens on parts it shows', () => {
        const sets = getFootballGatePartSets(true, null);

        for (const look of [DEFAULT_MALE_FOOTBALL_GATE_LOOK, DEFAULT_FEMALE_FOOTBALL_GATE_LOOK]) {
            for (const part of look.split('.')) {
                const [setType, id] = part.split('-');

                if (setType === 'hd') continue;

                expect(sets?.[setType]?.has(Number(id)), part).toBe(true);
            }
        }
    });

    it("uses the hotel's own lists and ignores what is not a list of ids", () => {
        const sets = getFootballGatePartSets(true, { ch: [1, '2', -3, 'x'], lg: 'nope', sh: [] });

        expect(Object.keys(sets ?? {})).toEqual(['ch']);
        expect([...(sets?.ch ?? [])]).toEqual([1, 2]);
        expect(getFootballGatePartSets(true, { lg: 'nope' })?.ch.has(3111)).toBe(true);
        expect(getFootballGatePartSets(true, [1, 2])?.sh.has(906)).toBe(true);
    });

    it('offers every torso and legs part again when the hotel turns the limit off', () => {
        expect(getFootballGatePartSets(false, { ch: [1] })).toBeNull();
        expect(getFootballGateSetTypes(['ch', 'cp', 'cc', 'ca'], null)).toEqual(['ch', 'cp', 'cc', 'ca']);
    });
});
