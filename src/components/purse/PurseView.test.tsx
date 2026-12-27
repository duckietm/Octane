import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    links: [] as string[],
    openUrl: vi.fn(),
    clearRemember: vi.fn(),
    clearToken: vi.fn(),
    externalCalls: [] as unknown[][],
    config: {} as Record<string, unknown>,
    purse: null as Record<string, unknown> | null
}));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@octane/renderer')>()),
    CreateLinkEvent: (link: string) => mocks.links.push(link),
    LegacyExternalInterface: { available: false, call: (...args: unknown[]) => mocks.externalCalls.push(args) }
}));

vi.mock('../../api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../api')>();
    const value = (key: string, fallback: unknown) => {
        if (key in mocks.config) return mocks.config[key];
        if (key === 'system.currency.types') return [0, 5];
        if (key === 'currency.display.number.short') return false;
        if (key === 'currency.asset.icon.url') return '/currency/%type%.png';

        return fallback;
    };

    return {
        ...actual,
        GetConfigurationValue: value,
        GetOptionalConfigurationValue: value,
        LocalizeText: (key: string) => key,
        localizeWithFallback: (_key: string, fallback: string) => fallback,
        OpenUrl: mocks.openUrl,
        ClearRememberLogin: mocks.clearRemember,
        clearAccessToken: mocks.clearToken,
        SendMessageComposer: () => undefined
    };
});

vi.mock('../../hooks', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../hooks')>();

    return {
        ...actual,
        usePurse: () => ({
            hcDisabled: false,
            purse: mocks.purse ?? {
                activityPoints: new Map([
                    [0, 3692],
                    [5, 760]
                ]),
                clubDays: 0,
                clubPeriods: 0,
                clubLevel: 0,
                credits: 1234567,
                minutesUntilExpiration: -1
            }
        })
    };
});

import { useWiredCinematicStore } from '../../hooks/wired/wiredCinematicStore';
import { PurseView } from './PurseView';
import { HandheldPurseView } from './views/HandheldPurseView';

describe('PurseView (AIR purse_xml / PurseAreaExtension)', () => {
    afterEach(() => {
        cleanup();
        mocks.links.length = 0;
        mocks.config = {};
        mocks.openUrl.mockClear();
        mocks.clearRemember.mockClear();
        mocks.clearToken.mockClear();
        mocks.externalCalls.length = 0;
        mocks.purse = null;
        act(() => useWiredCinematicStore.getState().reset());
        vi.unstubAllGlobals();
    });

    it('forgets the local credentials on log out even when the server never answers', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => new Promise(() => undefined))
        );
        window.localStorage.setItem('octane.variables_explorer.keys:https://hotel:5#7', '{}');
        render(<PurseView />);

        fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

        await vi.waitFor(() => {
            expect(window.localStorage.getItem('octane.variables_explorer.keys:https://hotel:5#7')).toBeNull();
            expect(mocks.clearRemember).toHaveBeenCalled();
            expect(mocks.clearToken).toHaveBeenCalled();
        });
    });

    it('tells the website and the other tabs on the hotel-session channel, as App hears it, and reloads', async () => {
        const posted: { name: string; data: unknown }[] = [];

        class FakeChannel {
            constructor(public name: string) {}
            postMessage(data: unknown) {
                posted.push({ name: this.name, data });
            }
            close() {}
        }

        const reload = vi.fn();

        vi.stubGlobal('BroadcastChannel', FakeChannel);
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.resolve(new Response('{}')))
        );
        vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload } as Location);
        render(<PurseView />);

        fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

        await vi.waitFor(() => expect(reload).toHaveBeenCalled());

        expect(posted).toEqual([{ name: 'hotel-session', data: { type: 'logged-out' } }]);
        expect(mocks.externalCalls).toEqual([['logout']]);
        expect(fetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST', credentials: 'include' }));
        vi.restoreAllMocks();
    });

    it('keeps only the settings button while a wired cinematic controls the camera', () => {
        const { container } = render(<PurseView />);
        const purse = container.querySelector('.octane-purse');

        expect(purse?.closest('.hidden')).toBeNull();

        act(() => useWiredCinematicStore.setState({ controlled: true }));

        expect(container.querySelector('.octane-purse')).toBe(purse);
        expect(purse?.closest('.hidden')).not.toBeNull();

        const settings = screen.getByRole('button', { name: 'Settings' });

        expect(settings.closest('.hidden')).toBeNull();
        fireEvent.click(settings);
        fireEvent.click(screen.getByRole('menuitem', { name: 'Sound settings' }));
        expect(mocks.links).toEqual(['user-settings/show/audio']);

        act(() => useWiredCinematicStore.setState({ controlled: false }));
        expect(purse?.closest('.hidden')).toBeNull();
        expect(screen.getAllByRole('button', { name: 'Settings' })).toHaveLength(1);
    });

    it('keeps only the settings button of the phone purse as well, with its promos still mounted', () => {
        const action = { label: 'x', onClick: vi.fn() };
        const purse = (cinematic: boolean) => (
            <HandheldPurseView
                balances={[{ type: -1, amount: 5, onClick: vi.fn() }]}
                short={false}
                club={null}
                earnings={{ ...action, unseen: false }}
                help={action}
                logout={action}
                settingsLabel="Settings"
                settingsRows={[{ link: 'user-settings/show/audio', label: 'Sound settings' }]}
                onSettingsLink={(link) => mocks.links.push(link)}
                cinematic={cinematic}
            >
                <input aria-label="promo" />
            </HandheldPurseView>
        );
        const { rerender } = render(purse(false));
        const promo = screen.getByLabelText('promo');

        rerender(purse(true));
        expect(screen.getAllByRole('button')).toEqual([screen.getByRole('button', { name: 'Settings' })]);
        expect(screen.getByLabelText('promo')).toBe(promo);

        fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
        fireEvent.click(screen.getByRole('menuitem', { name: 'Sound settings' }));
        expect(mocks.links).toEqual(['user-settings/show/audio']);

        rerender(purse(false));
        expect(screen.getByRole('button', { name: 'Credits: 5' })).toBeInTheDocument();
        expect(screen.getByLabelText('promo')).toBe(promo);
    });

    it('puts each count in a clip box, so a long balance loses its leading digits rather than leaving the row', () => {
        const { container } = render(<PurseView />);
        const amount = container.querySelector('.currency--1 .octane-purse-button__amount');

        expect(amount?.parentElement).toHaveClass('octane-purse-button__clip');
        expect(amount?.closest('.octane-purse-currency')).toHaveClass('octane-purse-currency---1');
        expect(container.querySelector('.octane-purse-currency--0')).not.toBeNull();
    });

    it('counts the club periods as 31 days each, so a member with whole months left never reads Get', () => {
        mocks.purse = {
            activityPoints: new Map([[0, 1]]),
            clubDays: 0,
            clubPeriods: 2,
            clubLevel: 1,
            credits: 5,
            minutesUntilExpiration: -1
        };
        const { container } = render(<PurseView />);

        expect(screen.queryByText('Get')).toBeNull();
        expect(container.querySelector('.octane-purse__btn-days')).not.toBeNull();
    });

    it('centres the Help label on its field width in the 50 px button', () => {
        const { container } = render(<PurseView />);
        const label = container.querySelector<HTMLElement>('.octane-purse__help-label');

        // jsdom loads no font: the width is unknown and the label starts at the button's centre, 22 px into the padding box.
        expect(label).toHaveTextContent('Help');
        expect(label?.style.left).toBe('22px');
    });

    it('shows each amount as the whole number, as AIR does', () => {
        const { container } = render(<PurseView />);
        const amounts = Array.from(container.querySelectorAll('.octane-purse-button__amount')).map((element) => element.textContent?.trim());

        expect(amounts).toEqual(['760', '1234567', '3692']);
    });

    it('opens what a currency row is about', () => {
        mocks.config['web.shop.relativeUrl'] = '/shop';
        render(<PurseView />);

        fireEvent.click(screen.getByRole('button', { name: 'Duckets: 3692' }));
        fireEvent.click(screen.getByRole('button', { name: 'Diamonds: 760' }));
        fireEvent.click(screen.getByRole('button', { name: 'Credits: 1234567' }));

        expect(mocks.links).toEqual(['catalog/open/ducket_info', 'catalog/open/loyalty_info']);
        expect(mocks.openUrl).toHaveBeenCalledWith('/shop');
    });

    it('offers to join the club without club days', () => {
        render(<PurseView />);

        expect(screen.getByText('Get')).toBeInTheDocument();
    });

    it('keeps Help / Log out / Settings in the action column and opens AIR settings rows', () => {
        const { container } = render(<PurseView />);

        const actionButtons = within(container.querySelector('.octane-purse__col--actions') as HTMLElement).getAllByRole('button');
        expect(actionButtons.map((button) => button.textContent?.trim() || button.getAttribute('aria-label'))).toEqual(['Help', 'Log out', 'Settings']);

        fireEvent.click(screen.getByRole('button', { name: 'Settings' }));

        const rows = within(screen.getByRole('menu')).getAllByRole('menuitem');
        expect(rows.map((row) => row.textContent)).toEqual(['Sound settings', 'Chat settings', 'Other settings', 'Word filter']);

        fireEvent.click(rows[0]);
        expect(mocks.links).toEqual(['user-settings/show/audio']);
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('adds the Discord row with discord.enabled and drops the word filter without user.custom.filter.enabled', () => {
        mocks.config['discord.enabled'] = true;
        mocks.config['user.custom.filter.enabled'] = false;
        render(<PurseView />);

        fireEvent.click(screen.getByRole('button', { name: 'Settings' }));

        const rows = within(screen.getByRole('menu')).getAllByRole('menuitem');
        expect(rows.map((row) => row.textContent)).toEqual(['Sound settings', 'Discord settings', 'Chat settings', 'Other settings']);
    });
});

describe('PurseView in the phone layout', () => {
    const phone = async (active: boolean) => {
        const { act } = await import('@testing-library/react');
        const { useHandheldStore } = await import('../../state/handheldStore');
        const { useHandheldHudStore } = await import('../../state/handheldHudStore');

        act(() => {
            useHandheldStore.setState({ layout: { active, orientation: active ? 'portrait' : 'landscape' } });
            useHandheldHudStore.setState({ sideOpen: false });
        });
    };

    afterEach(async () => {
        cleanup();
        mocks.links.length = 0;
        mocks.config = {};
        mocks.openUrl.mockClear();
        await phone(false);
    });

    it('shows the configured balances as one chip and nothing of the desktop purse', async () => {
        await phone(true);

        const { container } = render(<PurseView />);
        const balances = Array.from(container.querySelectorAll('.octane-handheld-purse__balance'));

        expect(balances.map((balance) => `${balance.getAttribute('data-currency')}=${balance.textContent}`)).toEqual(['-1=1,234,567', '0=3,692', '5=760']);
        expect(container.querySelector('.octane-purse')).toBeNull();
        expect(container.querySelector('.octane-handheld-purse__panel')).toBeNull();
    });

    it('leaves out a currency the hotel does not list in system.currency.types', async () => {
        mocks.config['system.currency.types'] = [5];
        await phone(true);

        const { container } = render(<PurseView />);

        expect(Array.from(container.querySelectorAll('.octane-handheld-purse__balance')).map((balance) => balance.getAttribute('data-currency'))).toEqual([
            '-1',
            '5'
        ]);
    });

    it('unfolds the desktop purse actions from the arrow, with the same links', async () => {
        mocks.config['web.shop.relativeUrl'] = '/shop';
        await phone(true);

        const { container } = render(<PurseView />);

        fireEvent.click(screen.getByRole('button', { name: 'Credits: 1234567' }));
        fireEvent.click(screen.getByRole('button', { name: 'Duckets: 3692' }));
        fireEvent.click(screen.getByRole('button', { name: 'Diamonds: 760' }));
        fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
        fireEvent.click(container.querySelector('[data-action="club"]'));
        fireEvent.click(screen.getByRole('button', { name: 'Earnings' }));
        fireEvent.click(screen.getByRole('button', { name: 'Help' }));
        fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
        fireEvent.click(screen.getByRole('menuitem', { name: 'Other settings' }));

        expect(mocks.openUrl).toHaveBeenCalledWith('/shop');
        expect(mocks.links).toEqual([
            'catalog/open/ducket_info',
            'catalog/open/loyalty_info',
            'habboUI/open/hccenter',
            'habboUI/open/vault',
            'help/show',
            'user-settings/show/other'
        ]);
        expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Show less' }));

        expect(container.querySelector('.octane-handheld-purse__panel')).toBeNull();
    });

    it('is the desktop purse again outside the phone layout', async () => {
        await phone(false);

        const { container } = render(<PurseView />);

        expect(container.querySelector('.octane-purse')).not.toBeNull();
        expect(container.querySelector('.octane-handheld-purse')).toBeNull();
    });
});
