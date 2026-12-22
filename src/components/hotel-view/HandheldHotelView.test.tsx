/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { getDayNightSlot } from '../../api/hotel-view/DayNightScene';
import { useHandheldStore } from '../../state/handheldStore';
import { DAY_NIGHT_MOMENT_STORAGE_KEY, useHotelDayNightMomentStore } from './hotelDayNightMomentStore';

const landing = vi.hoisted(() => ({ handler: null as ((event: unknown) => void) | null, homeRoomId: 0, config: {} as Record<string, unknown> }));

// The landing packets: plain constructors that keep their arguments, so a test can see what was sent.
vi.mock('@octane/renderer', async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const composer = (name: string) =>
        class {
            public readonly name = name;
            public readonly args: unknown[];
            constructor(...args: unknown[]) {
                this.args = args;
            }
        };

    return {
        ...actual,
        HotelViewLandingEvent: class {},
        HotelViewLandingRequestComposer: composer('request'),
        HotelViewLandingResetVotesComposer: composer('resetVotes'),
        HotelViewLandingSaveComposer: composer('save'),
        HotelViewLandingSaveSceneComposer: composer('saveScene'),
        HotelViewLandingVoteComposer: composer('vote')
    };
});

vi.mock('../../api', async () => {
    const actual = await vi.importActual<typeof import('../../api')>('../../api');

    return {
        ...actual,
        SendMessageComposer: vi.fn(),
        GetConfigurationValue: (key: string, fallback: unknown) => (key in landing.config ? landing.config[key] : fallback),
        GetOptionalConfigurationValue: (key: string, fallback: unknown) => (key in landing.config ? landing.config[key] : fallback),
        localizeWithFallback: (_key: string, fallback: string, params: string[] = [], values: string[] = []) =>
            (params ?? []).reduce((text, param, index) => text.replace(`%${param}%`, values[index]), fallback)
    };
});
vi.mock('../../api/utils/LocalizeText', () => ({ LocalizeText: (key: string) => key }));

vi.mock('../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../hooks')>('../../hooks');

    return {
        ...actual,
        useMessageEvent: (_type: unknown, handler: (event: unknown) => void) => {
            landing.handler = handler;
        }
    };
});

vi.mock('../../hooks/navigator/useNavigatorData', () => ({ useNavigatorData: () => ({ navigatorData: { homeRoomId: landing.homeRoomId } }) }));
vi.mock('../../hooks/catalog/useCursedDragonAdoption', () => ({
    useCursedDragonAdoption: () => ({ claimState: 0, open: vi.fn(), checkAvailability: vi.fn() })
}));

vi.mock('../../common', async () => {
    const actual = await vi.importActual<typeof import('../../common')>('../../common');

    return {
        ...actual,
        LayoutAvatarImageView: ({ classNames = [], figure }: { classNames?: string[]; figure?: string }) => (
            <div className={classNames.join(' ')} data-figure={figure} data-testid="avatar" />
        )
    };
});

// The window itself is DraggableWindow's business (and tested there); here it is a plain box that shows what it was given.
vi.mock('../../common/draggable-window', () => ({
    DraggableWindow: ({ children, handheldSheet }: { children: React.ReactNode; handheldSheet?: boolean }) => (
        <div data-sheet={String(!!handheldSheet)} data-testid="window">
            {children}
        </div>
    )
}));

import { CreateLinkEvent, GetEventDispatcher, GetSessionDataManager, OctaneEventType } from '@octane/renderer';
import { SendMessageComposer } from '../../api';
import { HotelView } from './HotelView';

const slot = (id: number, type: string, extra: Record<string, unknown> = {}) => ({
    id,
    enabled: true,
    type,
    title: `Title ${id}`,
    body: `Body ${id}`,
    imageUrl: '',
    buttonText: '',
    link: '',
    progress: 0,
    progressLabel: '',
    configJson: '{}',
    ...extra
});

const SCENE = {
    backgroundUrl: 'https://images.example/bg.png',
    leftUrl: '',
    rightUrl: '',
    drapeUrl: '',
    leftX: -1,
    leftY: -1,
    rightX: -1,
    rightY: -1,
    drapeX: -1,
    drapeY: -1,
    hallOfFameX: -1,
    hallOfFameY: -1,
    hallOfFameEnabled: true,
    hallOfFameMode: 'latest_registered',
    hallOfFameCurrencyType: 0,
    hallOfFameUsers: [{ id: 7, username: 'Frank', figure: 'hd-180-1', gender: 'M' }],
    backgroundUnderToolbar: true,
    christmasEnabled: false
};

const SLOTS = [
    slot(1, 'catalogpromo', {
        buttonText: 'Open Catalogue',
        link: 'catalog/open',
        configJson: JSON.stringify({ catalogPage: 'new_furni', secondaryButtonText: 'Help', secondaryLink: 'help/show' })
    }),
    slot(2, 'communitygoal', {
        configJson: JSON.stringify({
            voteOptions: [
                { id: 1, label: 'Red' },
                { id: 2, label: 'Blue' }
            ],
            voteCounts: { 1: 3, 2: 5 }
        })
    }),
    slot(3, 'habbowaypromo', { enabled: false })
];

const sendLanding = (canEdit: boolean, slots = SLOTS, scene = SCENE) => act(() => landing.handler?.({ getParser: () => ({ canEdit, scene, slots }) }));

const sent = () => vi.mocked(SendMessageComposer).mock.calls.map(([message]) => message as unknown as { name: string; args: unknown[] });

const phone = (orientation: 'portrait' | 'landscape' = 'portrait') => act(() => useHandheldStore.setState({ layout: { active: true, orientation } }));

beforeEach(() => {
    landing.homeRoomId = 0;
    landing.config = {};
    vi.mocked(SendMessageComposer).mockClear();
    vi.mocked(CreateLinkEvent).mockClear();
});

afterEach(() => {
    cleanup();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('HotelView on a phone', () => {
    it('draws the scene and the enabled slots as cards, never the desktop stage', () => {
        phone();
        const { container } = render(<HotelView />);

        sendLanding(false);

        const view = screen.getByTestId('handheld-hotel-view');
        const cards = [...view.querySelectorAll('.octane-handheld-hotel__card:not(.is-hall-of-fame)')];

        expect(container.querySelector('.octane-hotel-view')).toBeNull();
        expect(container.querySelector('.hotelview-stage')).toBeNull();
        expect(cards.map((card) => card.getAttribute('data-type'))).toEqual(['catalogpromo', 'communitygoal']);
        expect(view.querySelector('.octane-handheld-hotel__backdrop')).toHaveStyle({ backgroundImage: 'url("https://images.example/bg.png")' });
        expect(within(view).getByRole('region', { name: 'Hall of Fame' })).toHaveTextContent('Frank');
        expect(view.querySelector('.octane-handheld-hotel__edit')).toBeNull();
    });

    it('runs the same links and packets as the desktop slots', () => {
        phone();
        render(<HotelView />);
        sendLanding(false);

        fireEvent.click(screen.getByRole('button', { name: 'Open Catalogue' }));
        fireEvent.click(screen.getByRole('button', { name: 'Help' }));
        fireEvent.click(screen.getByRole('button', { name: /Blue/ }));

        expect(vi.mocked(CreateLinkEvent).mock.calls.map(([link]) => link)).toEqual(['catalog/open/new_furni', 'help/show']);
        expect(
            sent()
                .filter((message) => message.name === 'vote')
                .map((message) => message.args)
        ).toEqual([[2, 2]]);
    });

    it('offers the home room when there is one, a new room otherwise', () => {
        phone();
        const { unmount } = render(<HotelView />);

        fireEvent.click(screen.getByRole('button', { name: 'Create room' }));
        unmount();

        landing.homeRoomId = 42;
        render(<HotelView />);
        fireEvent.click(screen.getByRole('button', { name: 'Go to home room' }));

        expect(vi.mocked(CreateLinkEvent).mock.calls.map(([link]) => link)).toEqual(['navigator/create', 'navigator/goto/home']);
    });

    it('gives staff a pencil per slot (disabled ones too) and opens the slot editor as a sheet that saves', () => {
        phone();
        render(<HotelView />);
        sendLanding(true);

        expect(screen.getByTestId('handheld-hotel-feed').querySelectorAll('.octane-handheld-hotel__card[data-disabled]')).toHaveLength(1);

        fireEvent.click(screen.getByRole('button', { name: 'Edit slot 1' }));

        const sheet = screen.getByTestId('window');

        expect(sheet).toHaveAttribute('data-sheet', 'true');
        expect(within(sheet).getByText('Edit slot 1', { selector: '.octane-handheld-sheet__title' })).toBeInTheDocument();
        fireEvent.change(within(sheet).getByDisplayValue('Title 1'), { target: { value: 'Fresh' } });
        fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));

        const save = sent().find((message) => message.name === 'save');

        expect(save?.args[0]).toMatchObject({ id: 1, title: 'Fresh' });
        expect(screen.queryByTestId('window')).toBeNull();
    });

    it('lays the Christmas decoration over the picture of the scene', () => {
        phone();
        render(<HotelView />);

        sendLanding(false, SLOTS, { ...SCENE, christmasEnabled: true });

        const decoration = screen.getByTestId('hotelview-christmas');

        expect(decoration).toHaveClass('is-handheld');
        expect(decoration.closest('.octane-handheld-hotel__scene')).toBeTruthy();
    });

    it('opens the scene editor from its own pencil, and its close button drops the changes', () => {
        phone('landscape');
        render(<HotelView />);
        sendLanding(true);

        fireEvent.click(screen.getByRole('button', { name: 'Edit HotelView images' }));

        const sheet = screen.getByTestId('window');

        expect(within(sheet).getByDisplayValue('https://images.example/bg.png')).toBeInTheDocument();
        fireEvent.click(within(sheet).getByRole('button', { name: 'generic.close' }));

        expect(screen.queryByTestId('window')).toBeNull();
        expect(sent().some((message) => message.name === 'saveScene')).toBe(false);
    });
});

describe('HotelView on the desktop', () => {
    it('keeps the stage with its positioned slots and no phone view', () => {
        const { container } = render(<HotelView />);

        sendLanding(true);

        expect(screen.queryByTestId('handheld-hotel-view')).toBeNull();
        expect(container.querySelector('.octane-hotel-view .hotelview-stage .hotelview-slots')).toBeTruthy();
        expect([...container.querySelectorAll('.hotelview-slot')].map((section) => section.className)).toEqual([
            'hotelview-slot hotelview-slot-1 hotelview-slot-catalogpromo',
            'hotelview-slot hotelview-slot-2 hotelview-slot-communitygoal',
            'hotelview-slot hotelview-slot-3 hotelview-slot-habbowaypromo hotelview-slot-disabled'
        ]);

        fireEvent.click(screen.getByRole('button', { name: 'Edit slot 2' }));

        expect(container.querySelector('form.hotelview-editor')).toBeTruthy();
        expect(screen.queryByTestId('window')).toBeNull();
    });

    it('runs the background on behind the toolbar unless the scene ends the view on top of it', () => {
        const { container } = render(<HotelView />);

        sendLanding(false);

        expect(container.querySelector('.octane-hotel-view')).not.toHaveClass('is-toolbar-opaque');
        expect(screen.queryByTestId('hotelview-toolbar-backdrop')).toBeNull();

        sendLanding(false, SLOTS, { ...SCENE, backgroundUnderToolbar: false });

        expect(container.querySelector('.octane-hotel-view')).toHaveClass('is-toolbar-opaque');
        expect(screen.getByTestId('hotelview-toolbar-backdrop')).toBeInTheDocument();
    });

    it('lets staff turn the background under the toolbar off, shows it at once and saves it with the scene', () => {
        const { container } = render(<HotelView />);

        sendLanding(true);
        fireEvent.click(screen.getByRole('button', { name: 'Edit HotelView background' }));

        const toggle = screen.getByRole('checkbox', { name: 'Background under the toolbar' });

        expect(toggle).toHaveAttribute('aria-checked', 'true');
        fireEvent.click(toggle);

        expect(toggle).toHaveAttribute('aria-checked', 'false');
        expect(container.querySelector('.octane-hotel-view')).toHaveClass('is-toolbar-opaque');

        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        const saved = sent().find((message) => message.name === 'saveScene');

        expect(saved?.args[0]).toMatchObject({ backgroundUnderToolbar: false, backgroundUrl: 'https://images.example/bg.png' });
    });

    it('draws the Christmas decoration only when the scene has it on', () => {
        render(<HotelView />);

        sendLanding(false);
        expect(screen.queryByTestId('hotelview-christmas')).toBeNull();

        sendLanding(false, SLOTS, { ...SCENE, christmasEnabled: true });
        expect(screen.getByTestId('hotelview-christmas')).toHaveAttribute('aria-hidden', 'true');
    });

    it('lets staff switch Christmas on, shows it at once and saves it with the scene', () => {
        render(<HotelView />);

        sendLanding(true);
        fireEvent.click(screen.getByRole('button', { name: 'Edit HotelView background' }));

        const toggle = screen.getByRole('checkbox', { name: 'Christmas decoration (snow and lights)' });

        expect(toggle).toHaveAttribute('aria-checked', 'false');
        expect(screen.queryByTestId('hotelview-christmas')).toBeNull();
        fireEvent.click(toggle);

        expect(toggle).toHaveAttribute('aria-checked', 'true');
        expect(screen.getByTestId('hotelview-christmas')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(sent().find((message) => message.name === 'saveScene')?.args[0]).toMatchObject({ christmasEnabled: true });
    });
});

describe('HotelView and the signed-in player', () => {
    it("draws the player's look, and the new one after a look change", () => {
        // A dispatcher with the renderer's subscribe API and a manager whose user data snapshot is replaced on a change.
        const listeners = new Map<string, Set<() => void>>();
        const dispatcher = {
            subscribe: (type: string, callback: () => void) => {
                if (!listeners.has(type)) listeners.set(type, new Set());
                listeners.get(type).add(callback);

                return () => listeners.get(type)?.delete(callback);
            }
        };
        let userData = { figure: 'hd-180-1', gender: 'M' };
        const originalDispatcher = vi.mocked(GetEventDispatcher).getMockImplementation();
        const originalManager = vi.mocked(GetSessionDataManager).getMockImplementation();

        vi.mocked(GetEventDispatcher).mockImplementation(() => dispatcher as unknown as ReturnType<typeof GetEventDispatcher>);
        vi.mocked(GetSessionDataManager).mockImplementation(
            () => ({ getUserDataSnapshot: () => userData }) as unknown as ReturnType<typeof GetSessionDataManager>
        );

        try {
            const { container } = render(<HotelView />);

            sendLanding(false);

            const avatar = () => container.querySelector('.hotelview-avatar-figure');

            expect(avatar()).toHaveAttribute('data-figure', 'hd-180-1');

            userData = { figure: 'hd-190-2.ch-210-66', gender: 'M' };
            act(() =>
                listeners.get(OctaneEventType.SESSION_DATA_UPDATED)?.forEach((callback) => {
                    callback();
                })
            );

            expect(avatar()).toHaveAttribute('data-figure', 'hd-190-2.ch-210-66');
        } finally {
            vi.mocked(GetEventDispatcher).mockImplementation(originalDispatcher);
            vi.mocked(GetSessionDataManager).mockImplementation(originalManager);
        }
    });
});

describe('HotelView as the day and night hotel', () => {
    const dayNight = (extra: Record<string, unknown> = {}) => {
        landing.config = { 'hotelview.daynight.enabled': true, 'hotelview.daynight.assets.url': 'https://cdn.example/hotelview', ...extra };
    };

    it('leaves the avatar and the side artwork out on the desktop', () => {
        dayNight();

        const { container } = render(<HotelView />);

        sendLanding(false);

        expect(screen.getByTestId('hotelview-daynight-scene')).toBeInTheDocument();
        expect(container.querySelector('.hotelview-avatar-figure')).toBeNull();
        expect(container.querySelector('.hotelview-edge-left')).toBeNull();
    });

    it('shows the avatar again when the hotel asks for it', () => {
        dayNight({ 'hotelview.daynight.avatar.enabled': true });

        const { container } = render(<HotelView />);

        sendLanding(false);

        expect(container.querySelector('.hotelview-avatar-figure')).not.toBeNull();
    });

    it('lets the player pick the time of day on the desktop, over the clock', () => {
        dayNight();
        act(() => useHotelDayNightMomentStore.getState().setMoment(null));

        render(<HotelView />);

        sendLanding(false);

        const scene = () => screen.getByTestId('hotelview-daynight-scene');

        fireEvent.click(screen.getByRole('button', { name: /^Time of day/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Night' }));

        expect(scene().dataset.slot).toBe('2');
        expect(scene().dataset.look).toBe('night');
        expect(window.localStorage.getItem(DAY_NIGHT_MOMENT_STORAGE_KEY)).toBe('night');
        expect(screen.getByRole('button', { name: 'Night' })).toHaveAttribute('aria-pressed', 'true');

        // At night a ghost haunts the hotel; by day there is none.
        expect(document.querySelector('.octane-daynight-ghost')).not.toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Day' }));

        expect(scene().dataset.slot).toBe('26');
        expect(document.querySelector('.octane-daynight-stack:not(.is-leaving) .octane-daynight-ghost')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Auto' }));

        expect(window.localStorage.getItem(DAY_NIGHT_MOMENT_STORAGE_KEY)).toBeNull();
    });

    it('offers no picker on a phone, which follows the clock', () => {
        dayNight();
        act(() => useHotelDayNightMomentStore.getState().setMoment('night'));
        phone();

        render(<HotelView />);

        sendLanding(false);

        expect(screen.queryByTestId('hotelview-daynight-picker')).toBeNull();
        expect(screen.getByTestId('hotelview-daynight-scene').dataset.slot).toBe(String(getDayNightSlot(new Date())));

        act(() => useHotelDayNightMomentStore.getState().setMoment(null));
    });

    it('is the picture of the phone hotel view, without the avatar', () => {
        dayNight();
        phone();

        const { container } = render(<HotelView />);

        sendLanding(false);

        expect(screen.getByTestId('hotelview-daynight-scene').className).toContain('is-fitted');
        expect(container.querySelector('.octane-handheld-hotel__avatar')).toBeNull();
        expect(container.querySelector('.octane-handheld-hotel__backdrop')).toBeNull();
        // The scene can hold the rooms' buttons, so it is not hidden from assistive tech and the list lets taps through.
        expect(container.querySelector('.octane-handheld-hotel__scene')).not.toHaveAttribute('aria-hidden');
        expect(screen.getByTestId('handheld-hotel-view')).toHaveAttribute('data-scene-art');
    });

    it('keeps the avatar in the normal hotel view', () => {
        phone();

        const { container } = render(<HotelView />);

        sendLanding(false);

        expect(container.querySelector('.octane-handheld-hotel__avatar')).not.toBeNull();
        expect(container.querySelector('.octane-handheld-hotel__scene')).toHaveAttribute('aria-hidden', 'true');
        expect(screen.getByTestId('handheld-hotel-view')).not.toHaveAttribute('data-scene-art');
    });
});
