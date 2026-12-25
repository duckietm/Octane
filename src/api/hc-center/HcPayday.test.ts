import type { ScrKickbackData } from '@octane/renderer';
import { describe, expect, it } from 'vitest';
import { getHcPaydayFigures } from './HcPayday';

const data = (values: Record<string, number>) =>
    ({ creditRewardForMonthlySpent: 0, creditRewardForStreakBonus: 0, kickbackPercentage: 0.1, totalCreditsSpent: 0, ...values }) as unknown as ScrKickbackData;

describe('HC payday figures', () => {
    it('has none before the server answered', () => {
        expect(getHcPaydayFigures(null)).toBeNull();
    });

    it('rounds as AIR: two decimals before, whole credits after', () => {
        expect(getHcPaydayFigures(data({ creditRewardForMonthlySpent: 33, creditRewardForStreakBonus: 5, totalCreditsSpent: 333 }))).toEqual({
            exact: '38.3',
            percent: '10',
            reward: 38
        });
        expect(getHcPaydayFigures(data({ kickbackPercentage: 0.29, totalCreditsSpent: 100, creditRewardForMonthlySpent: 29 }))).toEqual({
            exact: '29',
            percent: '29',
            reward: 29
        });
    });

    it('is zero when nothing was spent', () => {
        expect(getHcPaydayFigures(data({})).reward).toBe(0);
    });
});
