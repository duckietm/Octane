/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import type { DiscordPreferences } from '../../hooks';
import { useHandheldStore } from '../../state/handheldStore';

const state = vi.hoisted(() => ({ discord: null as { preferences: DiscordPreferences; updatePreferences: Mock } | null, opened: [] as string[] }));

vi.mock('../../api', async () => {
    const actual = await vi.importActual<typeof import('../../api')>('../../api');

    return {
        ...actual,
        GetConfigurationValue: (key: string, fallback: unknown) =>
            key === 'wired.discord.link' ? 'https://discord.example/wired' : key.endsWith('.discord.link') ? '' : fallback,
        LocalizeText: (key: string) => key,
        OpenUrl: (url: string) => state.opened.push(url)
    };
});

vi.mock('../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../hooks')>('../../hooks');

    return { ...actual, useDiscordSettings: () => state.discord };
});

vi.mock('../../common', async () => {
    const actual = await vi.importActual<typeof import('../../common')>('../../common');

    return { ...actual, LayoutAvatarImageView: () => <i /> };
});

import { AddLinkEventTracker } from '@octane/renderer';
import { DiscordSettingsView } from './DiscordSettingsView';

const open = () => {
    render(<DiscordSettingsView />);

    const tracker = [...vi.mocked(AddLinkEventTracker).mock.calls]
        .reverse()
        .map((call) => call[0])
        .find((entry) => entry.eventUrlPrefix === 'discord-settings/');

    act(() => tracker.linkReceived('discord-settings/show'));
};

beforeEach(() => {
    state.opened.length = 0;
    state.discord = { preferences: { showHabbo: true, shareActivity: false, hideInHiddenRooms: false, allowJoining: false }, updatePreferences: vi.fn() };
});

afterEach(() => {
    cleanup();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('the Discord settings on a phone', () => {
    it('shows the switches as rows with the desktop cascade, and the configured servers', () => {
        act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
        open();

        expect(document.querySelector('.octane-handheld-sheet.octane-handheld-discord')).toBeTruthy();
        expect(document.querySelector('.discord-settings-window')).toBeNull();

        const boxes = screen.getAllByRole('checkbox');

        // Sharing is off, so the two options under it are greyed out.
        expect(boxes.map((box) => box.getAttribute('aria-disabled'))).toEqual([null, null, 'true', 'true']);

        fireEvent.click(boxes[1]);

        expect(state.discord.updatePreferences).toHaveBeenCalledWith({ shareActivity: true });

        // Only the server with a link is offered.
        expect(screen.queryByTestId('discord-server-collectibles')).toBeNull();

        fireEvent.click(screen.getByTestId('discord-server-wired'));

        expect(state.opened).toEqual(['https://discord.example/wired']);
    });

    it('keeps the desktop window when not on a phone', () => {
        open();

        expect(document.querySelector('.discord-settings-window')).toBeTruthy();
        expect(document.querySelector('.octane-handheld-sheet')).toBeNull();
    });
});
