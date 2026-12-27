import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getCountdownEnd, getCountdownSecondsRemaining, getDefaultCountdownEnd, parseEditableCountdown, toEditableCountdown } from './HotelViewCountdown';

const END = Date.UTC(2026, 11, 31, 17, 0);

describe('hotel view countdown', () => {
    const zone = process.env.TZ;

    beforeEach(() => {
        process.env.TZ = 'America/New_York';
    });

    afterEach(() => {
        if (zone === undefined) delete process.env.TZ;
        else process.env.TZ = zone;
    });

    it('stores what staff type in their own time as one moment', () => {
        const stored = parseEditableCountdown('31/12/2026 12:00');

        expect(stored).toBe('2026-12-31T17:00:00.000Z');
        expect(toEditableCountdown(stored)).toBe('31/12/2026 12:00');

        process.env.TZ = 'Europe/Amsterdam';
        expect(getCountdownEnd(stored)).toBe(END);
        expect(toEditableCountdown(stored)).toBe('31/12/2026 18:00');
    });

    it('reads an old end without a zone as UTC, wherever the player is', () => {
        expect(getCountdownEnd('2026-12-31T17:00')).toBe(END);
        expect(getCountdownEnd('2026-12-31 17:00:00')).toBe(END);
        expect(getCountdownEnd('2026-12-31T19:00+02:00')).toBe(END);
    });

    it('refuses what is no date', () => {
        expect(parseEditableCountdown('31/02/2026 12:00')).toBeNull();
        expect(parseEditableCountdown('tomorrow')).toBeNull();
        expect(getCountdownEnd('')).toBeNull();
        expect(getCountdownEnd('soon')).toBeNull();
        expect(toEditableCountdown('soon')).toBe('');
    });

    it('counts down to zero, and a new countdown runs for a day', () => {
        expect(getCountdownSecondsRemaining('2026-12-31T17:00:00.000Z', END - 1500)).toBe(2);
        expect(getCountdownSecondsRemaining('2026-12-31T17:00:00.000Z', END + 1500)).toBe(0);
        expect(getCountdownSecondsRemaining(undefined, END)).toBeNull();
        expect(getCountdownSecondsRemaining(getDefaultCountdownEnd(END), END)).toBe(86400);
    });
});
