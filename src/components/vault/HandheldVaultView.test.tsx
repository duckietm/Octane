/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    handlers: new Map<unknown, (event: unknown) => void>(),
    sent: [] as string[],
    config: {} as Record<string, unknown>,
    link: null as null | ((url: string) => void)
}));

vi.mock('../../api/utils/LocalizeText', () => ({ LocalizeText: (key: string) => key }));
vi.mock('../../hooks', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => h.handlers.set(type, handler),
    useNotificationActions: () => ({ showSingleBubble: vi.fn(), showConfirm: vi.fn() }),
    usePurse: () => ({ purse: { activityPoints: new Map() } })
}));
vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    GetConfigurationValue: (key: string, fallback: unknown) => h.config[key] ?? fallback,
    SendMessageComposer: (composer: { constructor: { name: string } }) => h.sent.push(composer.constructor.name)
}));
vi.mock('@octane/renderer', async (importOriginal) => {
    const named = (name: string) => Object.defineProperty(class {}, 'name', { value: name });

    return {
        ...(await importOriginal<Record<string, unknown>>()),
        ...Object.fromEntries(
            [
                'EarningsCenterEvent',
                'EarningsClaimResultEvent',
                'IncomeRewardNotificationEvent',
                'RequestEarningsCenterComposer',
                'ClaimEarningsRewardComposer',
                'ClaimAllEarningsRewardsComposer'
            ].map((name) => [name, named(name)])
        ),
        AddLinkEventTracker: (tracker: { linkReceived: (url: string) => void }) => (h.link = (url) => tracker.linkReceived(url)),
        RemoveLinkEventTracker: () => undefined
    };
});

import * as R from '@octane/renderer';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';
import { VaultView } from './VaultView';

const open = () => {
    act(() => h.link?.('habboUI/open/vault'));
    act(() =>
        h.handlers.get(R.EarningsCenterEvent)?.({
            getParser: () => ({
                entries: [
                    { categoryKey: 'daily_gift', enabled: true, claimable: true, rewards: [{ type: 'points', pointsType: 5, amount: 10 }] },
                    { categoryKey: 'games', enabled: true, claimable: false, rewards: [] }
                ]
            })
        })
    );
};

beforeEach(() => {
    h.sent = [];
    h.config = {};
});

afterEach(() => {
    cleanup();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('earnings on a phone', () => {
    it('keeps the desktop window when not on a phone', () => {
        render(<VaultView />);
        open();

        expect(document.querySelector('.octane-vault')).not.toBeNull();
        expect(screen.queryByTestId('handheld-vault')).toBeNull();
    });

    it('lists every category as a row, claims one and then all with the desktop packets', () => {
        act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
        render(<VaultView />);
        open();

        const daily = document.querySelector('[data-category="daily_gift"]') as HTMLElement;
        const games = document.querySelector('[data-category="games"]') as HTMLElement;

        expect(screen.getByTestId('handheld-vault')).toBeInTheDocument();
        expect(within(daily).getByText('10')).toBeInTheDocument();
        expect(within(games).getByRole('button')).toBeDisabled();

        fireEvent.click(within(daily).getByRole('button'));
        expect(h.sent.at(-1)).toBe('ClaimEarningsRewardComposer');
        // A claim under way locks the row and "claim all" until the result comes.
        expect(within(daily).getByRole('button')).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Richiedili Tutti' })).toBeDisabled();
    });

    it.each([false, true])('leaves the games row out when the hotel hides the wired earnings (phone: %s)', (phone) => {
        h.config['wired.game_earnings'] = false;
        if (phone) act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
        render(<VaultView />);
        open();

        expect(document.body.textContent).toContain('Daily gift');
        expect(document.body.textContent).not.toContain('Giochi');
    });

    it.each([false, true])('takes a second claim at once and unlocks only the row that was answered (phone: %s)', (phone) => {
        if (phone) act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
        render(<VaultView />);
        act(() => h.link?.('habboUI/open/vault'));

        const entry = (categoryKey: string, claimable = true) => ({ categoryKey, enabled: true, claimable, rewards: [] });

        act(() => h.handlers.get(R.EarningsCenterEvent)?.({ getParser: () => ({ entries: [entry('daily_gift'), entry('games')] }) }));

        const claims = () => screen.getAllByRole('button', { name: 'Riscatta' });

        fireEvent.click(claims()[0]);
        fireEvent.click(claims()[1]);
        expect(h.sent.filter((name) => name === 'ClaimEarningsRewardComposer')).toHaveLength(1);
        expect(claims()[1]).toBeDisabled();

        act(() =>
            h.handlers.get(R.EarningsClaimResultEvent)?.({
                getParser: () => ({ results: [{ categoryKey: 'daily_gift', success: false, hasEntry: true, entry: entry('daily_gift') }] })
            })
        );
        expect(claims()[0]).toBeEnabled();
        expect(claims()[1]).toBeDisabled();
    });

    it('claims everything from the bottom bar', () => {
        act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'landscape' } }));
        render(<VaultView />);
        open();

        fireEvent.click(screen.getByRole('button', { name: 'Richiedili Tutti' }));

        expect(h.sent.at(-1)).toBe('ClaimAllEarningsRewardsComposer');
    });

    it.each([false, true])('shows the wired chest row once it has something to claim, until the window closes (phone: %s)', (phone) => {
        if (phone) act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
        render(<VaultView />);
        const chest = (claimable: boolean) =>
            act(() =>
                h.handlers.get(R.EarningsCenterEvent)?.({
                    getParser: () => ({ entries: [{ categoryKey: 'wired_chest', enabled: true, claimable, rewards: [{ type: 'credits', amount: 3 }] }] })
                })
            );

        open();
        chest(false);
        expect(screen.queryByText('Wired Chests')).toBeNull();

        chest(true);
        expect(screen.getByText('Wired Chests')).toBeInTheDocument();
        chest(false);
        expect(screen.getByText('Wired Chests')).toBeInTheDocument();

        act(() => h.link?.('habboUI/close/vault'));
        act(() => h.link?.('habboUI/open/vault'));
        expect(screen.queryByText('Wired Chests')).toBeNull();
    });
});
