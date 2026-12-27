import { describe, expect, it } from 'vitest';
import { getCompetitionLink, plainCompetitionText, splitCompetitionText } from './roomCompetition';

describe('room competition texts', () => {
    it('splits a text at its underlined words and drops the other markup', () => {
        expect(splitCompetitionText('More <b>news</b>? Go to the <u>Hotel <b>View</b></u>!')).toEqual([
            { start: 0, text: 'More news? Go to the ', linked: false },
            { start: 28, text: 'Hotel View', linked: true },
            { start: 52, text: '!', linked: false }
        ]);
        expect(splitCompetitionText('')).toEqual([]);
        expect(plainCompetitionText('<b>3</b> votes')).toBe('3 votes');
    });

    it('links the same results as the official client', () => {
        expect(getCompetitionLink('submit', 3)).toBe('catalog');
        expect([0, 1, 6].map((result) => getCompetitionLink('submit', result))).toEqual(['hotel', 'hotel', 'hotel']);
        expect([2, 4].map((result) => getCompetitionLink('submit', result))).toEqual([null, null]);
        expect(getCompetitionLink('vote', 1)).toBe('talent');
        expect(getCompetitionLink('vote', 0)).toBeNull();
    });
});
