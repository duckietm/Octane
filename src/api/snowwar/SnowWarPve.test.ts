import { describe, expect, it } from 'vitest';
import {
    getPveEnemiesText,
    getPveHealthPercent,
    getPveHealthTone,
    getPveResultHeadline,
    getPveWaveText,
    SNOWWAR_MODE_COOPERATIVE,
    SNOWWAR_MODE_TEAMS,
    SNOWWAR_PVE_MODE_OPTIONS
} from './SnowWarPve';

describe('SnowWar cooperative mode helpers', () => {
    it('offers the team battle first and the snowman defence second', () => {
        expect(SNOWWAR_PVE_MODE_OPTIONS.map((option) => option.mode)).toEqual([SNOWWAR_MODE_TEAMS, SNOWWAR_MODE_COOPERATIVE]);
        expect(SNOWWAR_PVE_MODE_OPTIONS[1].nameFallback).toBe('Snowman defence');
    });

    it('fills in the wave and the enemies left', () => {
        expect(getPveWaveText('Wave %current%/%total%', 2, 5)).toBe('Wave 2/5');
        expect(getPveWaveText('Golf %current% van %total%', 0, 5)).toBe('Golf 0 van 5');
        expect(getPveEnemiesText('Enemies left: %count%', 3)).toBe('Enemies left: 3');
        expect(getPveEnemiesText('Enemies left: %count%', -2)).toBe('Enemies left: 0');
    });

    it('turns the hit points into a bar', () => {
        expect(getPveHealthPercent(null)).toBe(0);
        expect(getPveHealthPercent({ hitPoints: 5, maxHitPoints: 0 })).toBe(0);
        expect(getPveHealthPercent({ hitPoints: 25, maxHitPoints: 25 })).toBe(100);
        expect(getPveHealthPercent({ hitPoints: 6, maxHitPoints: 25 })).toBe(24);
        expect(getPveHealthPercent({ hitPoints: -1, maxHitPoints: 25 })).toBe(0);

        expect(getPveHealthTone(100)).toBe('good');
        expect(getPveHealthTone(50)).toBe('low');
        expect(getPveHealthTone(25)).toBe('critical');
    });

    it('names the result: only a defended snowman is a win', () => {
        expect(getPveResultHeadline(1)).toMatchObject({ won: true, textKey: 'snowwar.pve.win' });
        expect(getPveResultHeadline(2)).toMatchObject({ won: false, textKey: 'snowwar.pve.loss' });
        expect(getPveResultHeadline(0).won).toBe(false);
    });
});
