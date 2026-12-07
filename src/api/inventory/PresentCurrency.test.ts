import { describe, expect, it, vi } from 'vitest';

const texts = vi.hoisted(() => ({ map: {} as Record<string, string> }));

vi.mock('../utils/LocalizeText', () => ({ LocalizeText: (key: string) => texts.map[key] ?? key }));

import { getPresentCurrencyName, isAccountRewardPresent } from './PresentCurrency';

describe('a present that held currency', () => {
    it('names credits and duckets by the hotel texts, with the amount in front', () => {
        texts.map = { purse_coins: 'Coins', 'achievements.activitypoint.0': 'Pixels' };

        expect(getPresentCurrencyName('Credits', -1, 500)).toBe('500 Coins');
        expect(getPresentCurrencyName('Duckets', 0, 100)).toBe('100 Pixels');
    });

    it('falls back to English when the hotel has no text', () => {
        texts.map = {};

        expect(getPresentCurrencyName('Credits', -1, 500)).toBe('500 Credits');
        expect(getPresentCurrencyName('Duckets', 0)).toBe('Duckets');
    });

    it('names another currency by its own text, or as a plain gift', () => {
        texts.map = { 'achievements.activitypoint.5': 'Diamonds' };

        expect(getPresentCurrencyName('ActivityPoints_5', 5, 20)).toBe('20 Diamonds');
        expect(getPresentCurrencyName('ActivityPoints_103', 103, 3)).toBe('3 Gift');
    });

    it('counts club days and currency as account rewards', () => {
        expect(isAccountRewardPresent('h')).toBe(true);
        expect(isAccountRewardPresent('c')).toBe(true);
        expect(isAccountRewardPresent('s')).toBe(false);
        expect(isAccountRewardPresent(null)).toBe(false);
    });
});
