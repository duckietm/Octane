/* @vitest-environment jsdom */

import { AddLinkEventTracker, type ILinkEventTracker } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const opened = vi.hoisted(() => ({ urls: [] as string[] }));

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    GetConfigurationValue: () => 'https://hotel/habbopages/',
    OpenUrl: (url: string) => opened.urls.push(url)
}));
vi.mock('./fetchHabboPage', () => ({
    fetchHabboPage: async () => 'Help title|300;200\n<p>Read <a href="https://example.com/rules">the rules</a>.</p>'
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
import { HandheldOctanepediaView } from './HandheldOctanepediaView';
import { OctanepediaView } from './OctanepediaView';

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

beforeEach(() => {
    opened.urls = [];
    vi.mocked(AddLinkEventTracker).mockClear();
});

afterEach(() => {
    cleanup();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('HandheldOctanepediaView', () => {
    it('is a sheet with the page title and html, and closes from its header', () => {
        const onClose = vi.fn();
        const pageRef = { current: null as HTMLDivElement };

        render(<HandheldOctanepediaView html="<h1>Hi</h1><p>Text</p>" pageRef={pageRef} title="Help" onClose={onClose} />);

        expect(screen.getByTestId('window').dataset.sheet).toBe('true');
        expect(document.querySelector('.octane-handheld-sheet.octanepedia.octane-handheld-pedia')).toBeTruthy();
        expect(screen.getByText('Help')).toBeTruthy();
        expect(pageRef.current).toBe(screen.getByTestId('octanepedia-page'));
        expect(pageRef.current.querySelector('h1')?.textContent).toBe('Hi');

        fireEvent.click(document.querySelector('.octane-handheld-sheet__caption-button.is-close'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

describe('OctanepediaView on a phone', () => {
    const openPage = async () => {
        render(<OctanepediaView />);

        const tracker = vi.mocked(AddLinkEventTracker).mock.calls.at(-1)[0] as ILinkEventTracker;

        await act(async () => tracker.linkReceived('habbopages/rules'));
        await waitFor(() => expect(screen.getByText('Help title')).toBeTruthy());
    };

    it('shows the page in the phone sheet, opens its links outside and closes', async () => {
        phone();
        await openPage();

        expect(document.querySelector('.octane-handheld-pedia')).toBeTruthy();

        fireEvent.click(screen.getByText('the rules'));
        expect(opened.urls).toEqual(['https://example.com/rules']);

        fireEvent.click(document.querySelector('.octane-handheld-sheet__caption-button.is-close'));
        expect(document.querySelector('.octane-handheld-pedia')).toBeNull();
    });

    it('keeps the desktop window off a phone', async () => {
        await openPage();

        expect(document.querySelector('.octane-handheld-pedia')).toBeNull();
        expect(document.querySelector('.octanepedia__page')).toBeTruthy();
    });
});
