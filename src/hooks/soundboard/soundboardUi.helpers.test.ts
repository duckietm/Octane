import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
    formatSoundboardSeconds,
    getPadCooldownSeconds,
    getRemainingCooldownSeconds,
    holdPad,
    pruneExpiredPadCooldowns,
    shouldStartOwnCooldown
} from './soundboardUi.helpers';

describe('soundboard UI helpers', () => {
    it('does not duplicate the external snapshot inside the singleton source', () => {
        const source = readFileSync(resolve(process.cwd(), 'src/hooks/soundboard/useSoundboard.ts'), 'utf8');
        const stateScope = source.slice(source.indexOf('const useSoundboardState'), source.indexOf('export const useSoundboard'));

        expect(stateScope).not.toContain('useUserDataSnapshot(');
    });

    it('rounds a partial remaining second up', () => {
        expect(getRemainingCooldownSeconds(61_001, 2_000)).toBe(60);
    });

    it('returns zero when the cooldown has expired', () => {
        expect(getRemainingCooldownSeconds(2_000, 2_000)).toBe(0);
        expect(getRemainingCooldownSeconds(1_000, 2_000)).toBe(0);
    });

    it('starts cooldown only for the local account', () => {
        expect(shouldStartOwnCooldown(42, 42, 30)).toBe(true);
        expect(shouldStartOwnCooldown(42, 7, 30)).toBe(false);
        expect(shouldStartOwnCooldown(-1, -1, 30)).toBe(false);
    });

    it('does not start a zero-second cooldown', () => {
        expect(shouldStartOwnCooldown(42, 42, 0)).toBe(false);
    });

    it('holds one pad and counts its time down', () => {
        const held = holdPad({}, 7, 30, 1_000);

        expect(getPadCooldownSeconds(held, 7, 1_000)).toBe(30);
        expect(getPadCooldownSeconds(held, 7, 30_500)).toBe(1);
        expect(getPadCooldownSeconds(held, 8, 1_000)).toBe(0);
        expect(holdPad(held, 0, 30, 1_000)).toBe(held);
        expect(holdPad(held, 9, 0, 1_000)).toBe(held);
    });

    it('drops only the holds that ran out, and keeps the same object when none did', () => {
        const held = { 7: 5_000, 8: 50_000 };

        expect(pruneExpiredPadCooldowns(held, 1_000)).toBe(held);
        expect(pruneExpiredPadCooldowns(held, 6_000)).toEqual({ 8: 50_000 });
    });

    it('formats the time left of a pad', () => {
        expect(formatSoundboardSeconds(5)).toBe('0:05');
        expect(formatSoundboardSeconds(65)).toBe('1:05');
        expect(formatSoundboardSeconds(3_600)).toBe('1:00:00');
    });
});

