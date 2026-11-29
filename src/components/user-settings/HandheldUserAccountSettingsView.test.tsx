/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';

vi.mock('../../api', async () => {
    const actual = await vi.importActual<typeof import('../../api')>('../../api');

    return {
        ...actual,
        GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
        LocalizeText: (key: string) => key,
        localizeWithFallback: (_key: string, fallback: string) => fallback,
        getAccessToken: () => 'token'
    };
});

vi.mock('../../common', async () => {
    const actual = await vi.importActual<typeof import('../../common')>('../../common');

    return { ...actual, LayoutAvatarImageView: () => <i /> };
});

import { AddLinkEventTracker, CreateLinkEvent, GetSessionDataManager } from '@octane/renderer';
import { UserAccountSettingsView } from './UserAccountSettingsView';

const open = (section = '') => {
    render(<UserAccountSettingsView />);

    const tracker = [...vi.mocked(AddLinkEventTracker).mock.calls]
        .reverse()
        .map((call) => call[0] as any)
        .find((entry) => entry.eventUrlPrefix === 'user-account-settings/');

    act(() => tracker.linkReceived(`user-account-settings/show${section ? `/${section}` : ''}`));
};

const type = (key: string, value: string) => fireEvent.change(screen.getByTestId(`account-field-${key}`), { target: { value } });

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

beforeEach(() => {
    vi.mocked(GetSessionDataManager).mockReturnValue({ userName: 'Lotte', figure: 'hd-1' } as any);
    vi.mocked(CreateLinkEvent).mockClear();
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.mocked(GetSessionDataManager).mockReset();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('the account settings on a phone', () => {
    it('is a sheet with the three account actions as rows and a way back to the settings', () => {
        phone();
        open();

        expect(document.querySelector('.octane-handheld-sheet.octane-handheld-account')).toBeTruthy();
        expect(document.querySelector('.user-account-settings-window')).toBeNull();
        expect(screen.getByTestId('account-page-menu').textContent).toContain('Lotte');

        fireEvent.click(screen.getByTestId('handheld-page-back'));

        expect(CreateLinkEvent).toHaveBeenCalledWith('user-settings/show');
        expect(document.querySelector('.octane-handheld-account')).toBeNull();
    });

    it('opens a form as a page and keeps the desktop checks', () => {
        const fetchMock = vi.fn();

        vi.stubGlobal('fetch', fetchMock);
        phone();
        open();
        fireEvent.click(screen.getByTestId('account-open-password'));

        expect(screen.getByTestId('account-page-password')).toBeTruthy();

        fireEvent.click(screen.getByTestId('account-submit'));

        expect(screen.getByTestId('account-feedback').textContent).toBe('All fields are required.');

        type('current', 'oldpassword1');
        type('new', 'NewPassword1!');
        type('confirm', 'NewPassword2!');

        expect(screen.getByTestId('account-field-confirm').getAttribute('aria-invalid')).toBe('true');

        fireEvent.click(screen.getByTestId('account-submit'));

        expect(screen.getByTestId('account-feedback').textContent).toBe("The new passwords don't match.");
        expect(fetchMock).not.toHaveBeenCalled();

        // The eye shows the password as text.
        expect(screen.getByTestId('account-field-current').getAttribute('type')).toBe('password');
        fireEvent.click(screen.getAllByRole('button', { name: 'Show password' })[0]);
        expect(screen.getByTestId('account-field-current').getAttribute('type')).toBe('text');

        fireEvent.click(screen.getByTestId('handheld-page-back'));

        expect(screen.getByTestId('account-page-menu')).toBeTruthy();
    });

    it('sends the same request as the desktop', async () => {
        const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));

        vi.stubGlobal('fetch', fetchMock);
        phone();
        open('email');
        type('current', 'secret123');
        type('email', 'lotte@example.com');
        fireEvent.click(screen.getByTestId('account-submit'));

        await waitFor(() => expect(screen.getByTestId('account-feedback').textContent).toBe('Email updated successfully.'));

        const [endpoint, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];

        expect(endpoint).toBe('/api/auth/change-email');
        expect(JSON.parse(String(init.body))).toEqual({ currentPassword: 'secret123', newEmail: 'lotte@example.com' });
        expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token');
    });

    it('keeps the desktop window when not on a phone', () => {
        open();

        expect(document.querySelector('.user-account-settings-window')).toBeTruthy();
        expect(document.querySelector('.octane-handheld-sheet')).toBeNull();
    });
});
