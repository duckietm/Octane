import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const club = vi.hoisted(() => ({ now: 0, secondsLeft: 3600, secondsLeftWithGrace: 0, updateTime: 0 }));

vi.mock('@octane/renderer', () => ({ GetTickerTime: () => club.now }));
vi.mock('../../../../api', () => ({
    CatalogType: { BUILDER: 'BUILDERS_CLUB', NORMAL: 'NORMAL' },
    FriendlyTime: { format: () => '84 dagen' },
    GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
    isBuildersClubEnabled: () => true,
    LocalizeText: (key: string, parameters: string[] = [], values: string[] = []) => {
        const texts: Record<string, string> = {
            'builder.header.title': 'Jouw BC status: %BCSTATUS%',
            'builder.header.status.member': 'Full Member',
            'builder.header.status.grace': 'Grace',
            'builder.header.status.trial': 'Free Trial',
            'builder.header.status.membership': 'Resterende dagen: %DURATION%',
            'builder.header.status.limit': 'Geleende items: %COUNT%/%LIMIT%'
        };
        let text = texts[key] ?? key;

        parameters.forEach((parameter, index) => {
            text = text.replace(`%${parameter}%`, values[index]);
        });

        return text;
    },
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));
vi.mock('../../../../hooks', () => ({
    useCatalogData: () => ({ furniCount: 2, furniLimit: 1000, ...club }),
    useCatalogUiState: () => ({ currentType: 'BUILDERS_CLUB' })
}));

import { CatalogBuildersClubStatusView } from './CatalogBuildersClubStatusView';

describe('Builders Club header (AIR builder.header.status.*)', () => {
    it('draws the duration, count and limit as the orange bold values', () => {
        const { container } = render(<CatalogBuildersClubStatusView />);
        const lines = container.querySelectorAll('.octane-catalog-standard-header-description');
        const values = Array.from(container.querySelectorAll('.octane-catalog-builder-header-value')).map((value) => value.textContent);

        expect(lines[0]).toHaveTextContent('Resterende dagen: 84 dagen');
        expect(lines[1]).toHaveTextContent('Geleende items: 2/1000');
        expect(values).toEqual(['84 dagen', '2', '1000']);
    });

    it('goes from member to the grace period to the trial as the time runs out', () => {
        const title = () => {
            const { container, unmount } = render(<CatalogBuildersClubStatusView />);
            const texts = [
                container.querySelector('.octane-catalog-standard-header-title').textContent,
                container.querySelector('.is-builder-membership').textContent
            ];

            unmount();

            return texts;
        };

        Object.assign(club, { now: 60_000, secondsLeft: 60, secondsLeftWithGrace: 120, updateTime: 1 });
        expect(title()[0]).toBe('Jouw BC status: Full Member');

        club.now = 61_001;
        expect(title()[0]).toBe('Jouw BC status: Grace');

        club.now = 200_000;
        expect(title()).toEqual(['Jouw BC status: Free Trial', 'Resterende dagen: Free Trial']);
    });
});
