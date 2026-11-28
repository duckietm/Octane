import { describe, expect, it } from 'vitest';
import { backgroundTonerTrackColours, backgroundTonerTrackGradient } from './BackgroundTonerTracks';

// Echoes the packed value back, so the test reads which hue / saturation / lightness each stop asked for.
const echo = (hsl: number) => hsl;

describe('background toner tracks', () => {
    it('walk the hue from 0 to 255 at the chosen saturation and lightness', () => {
        const colours = backgroundTonerTrackColours('hue', 10, 0x80, 0x40, echo, 3);

        expect(colours).toEqual(['#008040', '#808040', '#ff8040']);
    });

    it('walk saturation and lightness with the other two values kept', () => {
        expect(backgroundTonerTrackColours('saturation', 0x20, 5, 0x30, echo, 2)).toEqual(['#200030', '#20ff30']);
        expect(backgroundTonerTrackColours('lightness', 0x20, 0x30, 5, echo, 2)).toEqual(['#203000', '#2030ff']);
    });

    it('never draws fewer than two stops', () => {
        expect(backgroundTonerTrackColours('hue', 0, 0, 0, echo, 1)).toHaveLength(2);
    });

    it('make a left-to-right gradient of thirteen stops', () => {
        const gradient = backgroundTonerTrackGradient('lightness', 0, 0, 0, () => 0xffffff);

        expect(gradient.startsWith('linear-gradient(90deg, #ffffff')).toBe(true);
        expect(gradient.match(/#ffffff/g)).toHaveLength(13);
    });
});
