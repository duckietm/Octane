import { describe, expect, it, vi } from 'vitest';

vi.mock('../octane', () => ({
    GetConfigurationValue: (key: string, fallback: string) => (key === 'activitypoint.name.5' ? 'tooltip.diamonds' : fallback)
}));

vi.mock('../utils/LocalizeText', () => ({
    LocalizeText: (key: string, _names?: string[], values?: string[]) => `${key}${values?.length ? `:${values.join(',')}` : ''}`
}));

vi.mock('../utils/localizeWithFallback', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

import { notEnoughBalanceAlert } from './NotEnoughBalanceAlert';

describe('notEnoughBalanceAlert', () => {
    it('uses the credits texts when credits are short', () => {
        expect(notEnoughBalanceAlert({ notEnoughCredits: true, activityPointType: 0 })).toEqual({
            title: 'catalog.alert.notenough.title',
            message: 'catalog.alert.notenough.credits.description'
        });
    });

    it('names the configured currency, duckets by default and a plain word for an unknown one', () => {
        expect(notEnoughBalanceAlert({ notEnoughCredits: false, activityPointType: 0 }).title).toBe(
            'catalog.alert.notenough.activitypoints.title:tooltip.duckets'
        );
        expect(notEnoughBalanceAlert({ notEnoughCredits: false, activityPointType: 5 }).message).toBe(
            'catalog.alert.notenough.activitypoints.description:tooltip.diamonds'
        );
        expect(notEnoughBalanceAlert({ notEnoughCredits: false, activityPointType: 103 }).title).toBe('catalog.alert.notenough.activitypoints.title:currency');
    });
});
