import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../state/handheldStore';

const links = vi.hoisted(() => ({ open: vi.fn() }));

vi.mock('../../../../api', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    OpenUrl: links.open
}));

vi.mock('../../../../common/layout/LayoutAvatarImageView', () => ({
    LayoutAvatarImageView: (props: { figure: string }) => <div data-figure={props.figure} data-testid="avatar" />
}));

const { parseOctaneInfo, OCTANE_ABOUT, OCTANE_REPORT_ISSUES_URL, NotificationAlertItem, NotificationAlertType } = await import('../../../../api');
const { HandheldOctaneInfoAlertView } = await import('./HandheldOctaneInfoAlertView');
const { HandheldOctaneAboutAlertView } = await import('./HandheldOctaneAboutAlertView');
const { OctaneInfoAlertView } = await import('./OctaneInfoAlertView');
const { OctaneSystemAlertView } = await import('./OctaneSystemAlertView');

/** What the server's AboutCommand sends after its [NITRO_INFO_V1] marker. */
const SERVER_TEXT =
    '<b>Polaris 4.2.0</b>\r\n' +
    '<b>Hotel Statistics</b>\r- Online Users: 12\r- Active Rooms: 3\r- Shop: 40 pages and 900 items.\r\n' +
    '<b>Server Statistics</b>\r- Uptime: 1 day, 2 hours\r- RAM Usage: 512/256MB\r\n' +
    '<b>Credits</b>\r- DuckieTM\r- simoleo89\r\n';

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

afterEach(() => {
    cleanup();
    links.open.mockClear();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('the :about / :info window on a phone', () => {
    it('reads the server text into a version and sections', () => {
        const { version, sections } = parseOctaneInfo(SERVER_TEXT);

        expect(version).toBe('Polaris 4.2.0');
        expect(sections.map((section) => [section.kind, section.lines.length])).toEqual([
            ['hotel', 3],
            ['server', 2],
            ['credits', 2]
        ]);
    });

    it('shows the version, statistics as label / value rows and the credits, and hands on report and close', () => {
        const onReport = vi.fn();
        const onClose = vi.fn();
        const { version, sections } = parseOctaneInfo(SERVER_TEXT);

        render(
            <HandheldOctaneInfoAlertView
                avatarFigure="hd-180-1"
                sections={sections}
                title="Hotel Info"
                version={version}
                onClose={onClose}
                onReport={onReport}
            />
        );

        const card = screen.getByTestId('handheld-octane-info');
        expect(within(card).getByText('Polaris 4.2.0')).toBeTruthy();
        expect(within(card).getByText('Online Users').nextElementSibling?.textContent).toBe('12');
        expect(within(card).getByText('Uptime').nextElementSibling?.textContent).toBe('1 day, 2 hours');
        expect(within(card).getByText('simoleo89')).toBeTruthy();
        expect(within(card).getByTestId('avatar').getAttribute('data-figure')).toBe('hd-180-1');

        fireEvent.click(within(card).getByText('🐞 Report Issues'));
        expect(onReport).toHaveBeenCalledTimes(1);

        fireEvent.click(within(card).getAllByRole('button', { name: /close/i })[0]);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('is what the desktop alert shows on a phone, and its report button opens the issues page', () => {
        phone();
        const item = new NotificationAlertItem([SERVER_TEXT], NotificationAlertType.OCTANE_INFO, null, null, 'nitro.info.title');

        render(<OctaneInfoAlertView item={item} onClose={vi.fn()} />);

        const card = screen.getByTestId('handheld-octane-info');
        fireEvent.click(within(card).getByText('🐞 Report Issues'));
        expect(links.open).toHaveBeenCalledWith(OCTANE_REPORT_ISSUES_URL);
    });
});

describe('the :octane / :client window on a phone', () => {
    it('shows both versions, the team as chips and the texts, and opens Discord and GitHub', () => {
        const onLink = vi.fn();

        render(<HandheldOctaneAboutAlertView clientVersion="3.6.0" rendererVersion="2.4.1" title="Octane" onClose={vi.fn()} onLink={onLink} />);

        const card = screen.getByTestId('handheld-octane-about');
        expect(within(card).getByText('Client v3.6.0')).toBeTruthy();
        expect(within(card).getByText('Renderer v2.4.1')).toBeTruthy();
        for (const name of OCTANE_ABOUT.team) expect(within(card).getByText(name)).toBeTruthy();
        expect(within(card).getByText(OCTANE_ABOUT.credits)).toBeTruthy();

        fireEvent.click(within(card).getByText('Discord'));
        fireEvent.click(within(card).getByText('GitHub'));
        expect(onLink.mock.calls.map((call) => call[0])).toEqual(OCTANE_ABOUT.links.map((link) => link.url));
    });

    it('is what the desktop alert shows on a phone, and closes it', () => {
        phone();
        const onClose = vi.fn();

        render(<OctaneSystemAlertView item={new NotificationAlertItem([], NotificationAlertType.OCTANE)} onClose={onClose} />);

        const card = screen.getByTestId('handheld-octane-about');
        fireEvent.click(within(card).getByText('GitHub'));
        expect(links.open).toHaveBeenCalledWith('https://github.com/duckietm/Octane');

        fireEvent.click(within(card).getByRole('button', { name: /close/i }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('keeps the desktop alert on a desktop', () => {
        render(<OctaneSystemAlertView item={new NotificationAlertItem([], NotificationAlertType.OCTANE)} onClose={vi.fn()} />);

        expect(screen.queryByTestId('handheld-octane-about')).toBeNull();
    });
});
