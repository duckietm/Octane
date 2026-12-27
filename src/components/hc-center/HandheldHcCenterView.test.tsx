/* @vitest-environment jsdom */

import { AddLinkEventTracker, CreateLinkEvent, type ILinkEventTracker } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({
    'hc.center': {
        'payday.info': true,
        'gift.info': true,
        'benefits.info': true,
        'payday.habbopage': 'hcpayday',
        'benefits.habbopage': 'hcbenefits'
    } as Record<string, unknown>,
    'catalog.links': { 'hc.buy_hc': 'hc_buy', 'hc.hc_gifts': 'hc_gifts' } as Record<string, unknown>
}));

const club = vi.hoisted(() => ({ purse: { clubDays: 5, clubPeriods: 0, minutesUntilExpiration: 0 }, sent: [] as unknown[] }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    UserSubscriptionComposer: class {
        constructor(public product: string) {}
    },
    ScrGetKickbackInfoMessageComposer: class {},
    ScrSendKickbackInfoMessageEvent: class {}
}));

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    FriendlyTime: { shortFormat: (seconds: number) => `time left ${seconds}` },
    GetConfigurationRecord: (key: string) => (config as Record<string, Record<string, unknown>>)[key] ?? {},
    LocalizeText: (key: string, _names?: string[], values?: string[]) => (values?.length ? `${key}:${values.join(',')}` : key),
    SendMessageComposer: (composer: unknown) => club.sent.push(composer)
}));

vi.mock('../../hooks', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    useInventoryBadges: () => ({ badgeCodes: ['HC1'], activate: () => 1, deactivate: () => {} }),
    useMessageEvent: () => {},
    usePurse: () => ({ purse: club.purse, clubStatus: 'active' }),
    useSessionInfo: () => ({ userFigure: 'hd-180-1' })
}));

vi.mock('../../common', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    LayoutAvatarImageView: () => <div data-testid="avatar" />,
    LayoutBadgeImageView: ({ badgeCode }: { badgeCode: string }) => <div data-testid={`badge-${badgeCode}`} />
}));

vi.mock('../../common/draggable-window', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    DraggableWindow: ({ children, handheldSheet }: PropsWithChildren<{ handheldSheet?: boolean }>) => (
        <div data-sheet={String(!!handheldSheet)} data-testid="window">
            {children}
        </div>
    )
}));

import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';
import { HandheldHcCenterView, type HandheldHcCenterViewProps } from './HandheldHcCenterView';
import { HcCenterView } from './HcCenterView';

const phone = (orientation: 'portrait' | 'landscape' = 'portrait') => act(() => useHandheldStore.setState({ layout: { active: true, orientation } }));

const renderTwin = (overrides: Partial<HandheldHcCenterViewProps> = {}) => {
    const props: HandheldHcCenterViewProps = {
        userFigure: 'hd-180-1',
        badgeCode: 'HC1',
        clubActive: true,
        statusTitle: 'Member',
        statusInfoHtml: 'You have <b>5 days</b> left',
        payday: { time: '3 days', amount: '120 credits' },
        gifts: { canRedeem: true, infoHtml: '2 gifts to claim' },
        benefitsInfoHtml: 'Lots of <i>benefits</i>',
        onBuy: vi.fn(),
        onPaydayInfo: vi.fn(),
        onGifts: vi.fn(),
        onBenefitsInfo: vi.fn(),
        onClose: vi.fn(),
        ...overrides
    };

    render(<HandheldHcCenterView {...props} />);

    return props;
};

beforeEach(() => {
    vi.mocked(AddLinkEventTracker).mockClear();
    vi.mocked(CreateLinkEvent).mockClear();
});

afterEach(() => {
    cleanup();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('HandheldHcCenterView', () => {
    it('is a full sheet with the status, payday, gifts and benefits as cards', () => {
        renderTwin();

        expect(screen.getByTestId('window').dataset.sheet).toBe('true');
        expect(document.querySelector('.octane-handheld-sheet.octane-handheld-club')).toBeTruthy();
        expect(screen.getByText('Member')).toBeTruthy();
        expect(screen.getByTestId('hc-center-status').querySelector('b')?.textContent).toBe('5 days');
        expect(screen.getByTestId('badge-HC1')).toBeTruthy();
        expect(screen.getByText('3 days')).toBeTruthy();
        expect(screen.getByText('120 credits')).toBeTruthy();
        expect(screen.getByText('2 gifts to claim')).toBeTruthy();
        expect(screen.getByTestId('hc-center-benefits').querySelector('i')?.textContent).toBe('benefits');
        expect(screen.getByTestId('hc-center-buy').textContent).toBe('hccenter.btn.extend');
        expect(screen.getByTestId('hc-center-gifts-button').textContent).toBe('hccenter.btn.gifts.redeem');
    });

    it('opens the payday breakdown under the payday card instead of the help page', () => {
        const props = renderTwin({ breakdown: <span>spent 300</span> });

        expect(screen.queryByTestId('hc-center-breakdown-card')).toBeNull();
        fireEvent.click(screen.getByTestId('hc-center-payday-breakdown'));

        expect(screen.getByTestId('hc-center-breakdown-card').textContent).toBe('spent 300');
        expect(props.onPaydayInfo).not.toHaveBeenCalled();
    });

    it('calls the handlers of every action', () => {
        const props = renderTwin();

        fireEvent.click(screen.getByTestId('hc-center-buy'));
        fireEvent.click(screen.getByTestId('hc-center-gifts-button'));
        fireEvent.click(screen.getByTestId('hc-center-payday-info'));
        fireEvent.click(screen.getByTestId('hc-center-payday-breakdown'));
        fireEvent.click(screen.getByTestId('hc-center-benefits-info'));
        fireEvent.click(document.querySelector('.octane-handheld-sheet__caption-button.is-close'));

        expect(props.onBuy).toHaveBeenCalledTimes(1);
        expect(props.onGifts).toHaveBeenCalledTimes(1);
        expect(props.onPaydayInfo).toHaveBeenCalledTimes(2);
        expect(props.onBenefitsInfo).toHaveBeenCalledTimes(1);
        expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    it('leaves out what the hotel hides, and the amount for a non-member', () => {
        renderTwin({ clubActive: false, payday: { time: 'soon', amount: null }, gifts: null, benefitsInfoHtml: null });

        expect(screen.queryByTestId('hc-center-gifts')).toBeNull();
        expect(screen.queryByTestId('hc-center-benefits')).toBeNull();
        expect(screen.queryByTestId('hc-center-payday-breakdown')).toBeNull();
        expect(screen.queryByText('hccenter.special.amount.title')).toBeNull();
        expect(screen.getByTestId('hc-center-buy').textContent).toBe('hccenter.btn.buy');
    });
});

describe('HcCenterView on a phone', () => {
    const open = () => {
        render(<HcCenterView />);

        const tracker = vi.mocked(AddLinkEventTracker).mock.calls.at(-1)[0] as ILinkEventTracker;

        act(() => tracker.linkReceived('habboUI/open/hccenter'));
    };

    it('hands its data and links to the phone twin', () => {
        phone();
        open();

        expect(document.querySelector('.octane-handheld-club')).toBeTruthy();
        expect(document.querySelector('.octane-hc-center-window')).toBeNull();
        expect(screen.getByText('hccenter.status.active')).toBeTruthy();

        fireEvent.click(screen.getByTestId('hc-center-buy'));
        expect(CreateLinkEvent).toHaveBeenLastCalledWith('catalog/open/hc_buy');
        fireEvent.click(screen.getByTestId('hc-center-gifts-button'));
        expect(CreateLinkEvent).toHaveBeenLastCalledWith('catalog/open/hc_gifts');
        fireEvent.click(screen.getByTestId('hc-center-payday-info'));
        expect(CreateLinkEvent).toHaveBeenLastCalledWith('habbopages/hcpayday');
        fireEvent.click(screen.getByTestId('hc-center-benefits-info'));
        expect(CreateLinkEvent).toHaveBeenLastCalledWith('habbopages/hcbenefits');

        fireEvent.click(document.querySelector('.octane-handheld-sheet__caption-button.is-close'));
        expect(document.querySelector('.octane-handheld-club')).toBeNull();
    });

    it.each([
        [95, 'time left 5700'],
        [60 * 20, 'time left 72000'],
        [60 * 24 * 4, 'time left 345600'],
        [0, 'time left 432000']
    ])('asks for the subscription on opening and shows %s minutes left as the official client does', (minutes, text) => {
        club.sent.length = 0;
        club.purse = { clubDays: 5, clubPeriods: 0, minutesUntilExpiration: minutes };
        phone();
        open();

        expect(club.sent).toContainEqual(expect.objectContaining({ product: 'habbo_club' }));
        expect(document.body.textContent).toContain(text);
    });

    it('keeps the desktop window off a phone', () => {
        open();

        expect(document.querySelector('.octane-handheld-club')).toBeNull();
        expect(document.querySelector('.octane-hc-center-window')).toBeTruthy();
    });

    it('offers to redeem only a gift that is waiting, and shows no payday of nothing', () => {
        phone();
        open();

        expect(screen.getByTestId('hc-center-gifts-button').textContent).toBe('hccenter.btn.gifts.view');
        expect(screen.queryByTestId('hc-center-payday-breakdown')).toBeNull();
        expect(screen.queryByText('hccenter.special.amount.title')).toBeNull();
    });
});
