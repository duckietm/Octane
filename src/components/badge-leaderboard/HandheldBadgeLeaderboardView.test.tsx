/* @vitest-environment jsdom */

import { AddLinkEventTracker } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BadgeLeaderboardResponse } from '../../api';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';
import { BadgeLeaderboardView } from './BadgeLeaderboardView';
import { HandheldBadgeLeaderboardView } from './HandheldBadgeLeaderboardView';

const entry = (userId: number, rank: number, score: number) => ({ userId, rank, score, username: `user${userId}`, figure: '' });
const entries = Array.from({ length: 12 }, (_, index) => entry(index + 1, index + 1, 100 - index));
const response = {
    viewerUserId: 12,
    badgeStats: [],
    thresholds: {},
    leaderboards: {
        totalBadges: { entries, totalPlayers: 12, viewerEntry: entries[11] },
        achievementLevel: { entries: [entry(5, 1, 40)], totalPlayers: 1 },
        rarity: {}
    }
} as unknown as BadgeLeaderboardResponse;

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    fetchBadgeLeaderboard: vi.fn(async () => response),
    getCachedBadgeLeaderboard: vi.fn(() => response),
    LocalizeText: (key: string) => key
}));

const open = () => {
    const tracker = vi.mocked(AddLinkEventTracker).mock.calls.at(-1)?.[0] as { linkReceived: (url: string) => void };

    act(() => tracker.linkReceived('badge-leaderboard/show'));
};
const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
const names = () => Array.from(document.querySelectorAll('.octane-handheld-leaderboard__name')).map((node) => node.textContent);

describe('BadgeLeaderboardView on a phone', () => {
    beforeEach(() => vi.mocked(AddLinkEventTracker).mockClear());
    afterEach(() => {
        cleanup();
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    it('keeps the desktop window off the phone', async () => {
        render(<BadgeLeaderboardView />);
        open();

        expect(await screen.findByRole('combobox')).not.toBeNull();
        expect(screen.queryByTestId('handheld-badge-leaderboard')).toBeNull();
    });

    it('shows the boards as tabs, pages through the ranking and closes', async () => {
        phone();
        render(<BadgeLeaderboardView />);
        open();

        await screen.findByTestId('handheld-badge-leaderboard');
        expect(document.querySelector('.octane-badge-leaderboard__window')).toBeNull();
        expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
            'badge_leaderboard.option.total_badges',
            'badge_leaderboard.option.achievement_level'
        ]);
        expect(screen.getByText('badge_leaderboard.info.total_badges')).not.toBeNull();

        // The first ten, and the viewer (rank 12) under them.
        expect(names()).toEqual([...entries.slice(0, 10).map((item) => item.username), 'user12']);
        expect(document.querySelector('.is-viewer-extra')?.getAttribute('aria-current')).toBe('true');
        expect(screen.getByText('1 / 2')).not.toBeNull();
        expect(screen.getByTestId('leaderboard-previous')).toBeDisabled();

        fireEvent.click(screen.getByTestId('leaderboard-next'));

        expect(names()).toEqual(['user11', 'user12']);
        expect(document.querySelector('.is-viewer-extra')).toBeNull();
        expect(document.querySelector('.is-current-user .octane-handheld-leaderboard__name')?.textContent).toBe('user12');
        expect(screen.getByTestId('leaderboard-next')).toBeDisabled();

        fireEvent.click(screen.getByTestId('leaderboard-previous'));
        expect(screen.getByText('1 / 2')).not.toBeNull();

        fireEvent.click(screen.getByRole('tab', { name: 'badge_leaderboard.option.achievement_level' }));

        expect(screen.getByText('badge_leaderboard.title.achievement_level')).not.toBeNull();
        expect(names()).toEqual(['user5']);

        fireEvent.click(document.querySelector<HTMLButtonElement>('.octane-handheld-sheet__caption-button.is-close'));
        expect(screen.queryByTestId('handheld-badge-leaderboard')).toBeNull();
    });
});

describe('HandheldBadgeLeaderboardView', () => {
    afterEach(cleanup);

    it('hands the tabs, the pages and the close to its handlers', () => {
        const props = {
            categories: [
                { key: 'totalBadges', option: 'Total' },
                { key: 'achievementLevel', option: 'Achievements' }
            ],
            activeKey: 'totalBadges',
            onCategory: vi.fn(),
            title: 'Most badges',
            info: 'Who has the most badges',
            emblem: 'emblem.png',
            rows: [{ entry: entry(1, 1, 9), isCurrentUser: false }],
            state: null,
            pageIndex: 1,
            totalPages: 3,
            onPrevious: vi.fn(),
            onNext: vi.fn(),
            onOpenProfile: vi.fn(),
            onClose: vi.fn()
        };

        render(<HandheldBadgeLeaderboardView {...props} />);

        expect(document.querySelector('[data-rank="1"]')).not.toBeNull();

        fireEvent.click(screen.getByRole('button', { name: /user1/ }));
        expect(props.onOpenProfile).toHaveBeenCalledWith(1);

        fireEvent.click(screen.getByRole('tab', { name: 'Achievements' }));
        expect(props.onCategory).toHaveBeenCalledWith('achievementLevel');

        fireEvent.click(screen.getByTestId('leaderboard-previous'));
        fireEvent.click(screen.getByTestId('leaderboard-next'));
        expect(props.onPrevious).toHaveBeenCalledTimes(1);
        expect(props.onNext).toHaveBeenCalledTimes(1);

        fireEvent.click(document.querySelector<HTMLButtonElement>('.octane-handheld-sheet__caption-button.is-close'));
        expect(props.onClose).toHaveBeenCalled();
    });

    it('says why there is no board yet', () => {
        render(
            <HandheldBadgeLeaderboardView
                activeKey=""
                categories={[]}
                emblem={null}
                info={null}
                pageIndex={0}
                rows={[]}
                state={{ text: 'The leaderboard is not available right now.', isError: true }}
                title="Most badges"
                totalPages={1}
                onCategory={vi.fn()}
                onClose={vi.fn()}
                onNext={vi.fn()}
                onOpenProfile={vi.fn()}
                onPrevious={vi.fn()}
            />
        );

        expect(screen.getByRole('alert').textContent).toBe('The leaderboard is not available right now.');
        expect(screen.queryByTestId('leaderboard-next')).toBeNull();
    });
});
