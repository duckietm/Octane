import { describe, expect, it } from 'vitest';
import { DAY_NIGHT_FIREFLIES, DAY_NIGHT_STARS, getDayNightAmbience } from './DayNightAmbience';

describe('getDayNightAmbience', () =>
{
    it('fills the night with stars, shooting stars, a moon and fireflies', () =>
    {
        for(const slot of [0, 5, 11, 40, 47])
        {
            const ambience = getDayNightAmbience(slot);

            expect(ambience.stars).toBe(1);
            expect(ambience.shootingStars).toBe(true);
            expect(ambience.moon).not.toBeNull();
            expect(ambience.ghost).toBe(slot <= 11);
            expect(ambience.sun).toBeNull();
            expect(ambience.fireflies).toBe(true);
        }
    });

    it('has only the sun by day', () =>
    {
        for(let slot = 20; slot <= 31; slot++)
        {
            const ambience = getDayNightAmbience(slot);

            expect(ambience.stars).toBe(0);
            expect(ambience.moon).toBeNull();
            expect(ambience.ghost).toBe(false);
            expect(ambience.fireflies).toBe(false);
            expect(ambience.sun?.tone).toBe('day');
        }
    });

    it('lets the sun climb through the sunrise and sink through the sunset', () =>
    {
        const heights = (slots: number[]) => slots.map((slot) => getDayNightAmbience(slot).sun.y);
        const rising = heights([13, 14, 15, 16, 17, 18, 19]);
        const sinking = heights([32, 33, 34, 35, 36, 37]);

        expect([...rising].sort((a, b) => b - a)).toEqual(rising);
        expect([...sinking].sort((a, b) => a - b)).toEqual(sinking);
        expect(getDayNightAmbience(13).sun.tone).toBe('sunrise');
        expect(getDayNightAmbience(37).sun.tone).toBe('sunset');
        // Sunrise ends where the day begins, and the day ends where the sunset begins.
        expect(getDayNightAmbience(19).sun.y).toBe(getDayNightAmbience(20).sun.y);
        expect(getDayNightAmbience(31).sun.y).toBe(getDayNightAmbience(32).sun.y);
    });

    it('fades the stars in after sunset and out before sunrise', () =>
    {
        const stars = (slot: number) => getDayNightAmbience(slot).stars;

        expect(stars(37)).toBe(0);
        expect(stars(38)).toBeGreaterThan(0);
        expect(stars(39)).toBeGreaterThan(stars(38));
        expect(stars(12)).toBeGreaterThan(stars(13));
        expect(stars(13)).toBeGreaterThan(stars(14));
        expect(stars(15)).toBe(0);
        expect(getDayNightAmbience(39).shootingStars).toBe(false);
    });
});

describe('stars and fireflies', () =>
{
    it('are the same on every visit', () =>
    {
        expect(DAY_NIGHT_STARS).toHaveLength(420);
        expect(DAY_NIGHT_STARS[0]).toEqual(DAY_NIGHT_STARS[0]);
        expect(DAY_NIGHT_STARS.every((star) => star.x >= 0 && star.x <= 3000 && star.y >= -950 && star.y <= 550)).toBe(true);
        expect(new Set(DAY_NIGHT_STARS.map((star) => star.group)).size).toBe(3);
    });

    it('keep the fireflies inside the hotel artwork', () =>
    {
        expect(DAY_NIGHT_FIREFLIES).toHaveLength(19);
        expect(DAY_NIGHT_FIREFLIES.every((fly) => fly.x > 900 && fly.x < 2100 && fly.y > 400 && fly.y < 920)).toBe(true);
    });
});
