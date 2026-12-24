/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import type { TranslationValue } from '../../hooks';
import { useHandheldStore } from '../../state/handheldStore';
import { selectOption } from '../../test-utils/selectOption';

const state = vi.hoisted(() => ({ translation: null as Partial<TranslationValue> | null }));

vi.mock('../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../hooks')>('../../hooks');

    return { ...actual, useTranslation: () => state.translation };
});

import { AddLinkEventTracker, CreateLinkEvent } from '@octane/renderer';
import { TranslationSettingsView } from './TranslationSettingsView';

const open = () => {
    render(<TranslationSettingsView />);

    const tracker = [...vi.mocked(AddLinkEventTracker).mock.calls]
        .reverse()
        .map((call) => call[0])
        .find((entry) => entry.eventUrlPrefix === 'translation-settings/');

    act(() => tracker.linkReceived('translation-settings/show'));
};

beforeEach(() => {
    vi.mocked(CreateLinkEvent).mockClear();
    state.translation = {
        settings: { enabled: false, uiTextLanguage: '', incomingTargetLanguage: 'nl', outgoingTargetLanguage: 'en' },
        supportedLanguages: [
            { code: 'nl', name: 'Nederlands' },
            { code: 'en', name: 'English' }
        ],
        availableTextLocales: [],
        languagesLoading: false,
        localizationTextsLoading: false,
        lastIncomingLanguage: 'en',
        lastOutgoingLanguage: 'nl',
        lastError: '',
        updateSettings: vi.fn(),
        ensureSupportedLanguagesLoaded: vi.fn(),
        getLanguageName: (code: string) => code
    };
});

afterEach(() => {
    cleanup();
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('the translation settings on a phone', () => {
    it('is a settings page with the switch, the languages and the refresh', async () => {
        act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
        open();

        expect(document.querySelector('.octane-handheld-sheet.octane-handheld-translation')).toBeTruthy();
        expect(document.querySelector('.translation-settings-window')).toBeNull();

        fireEvent.click(screen.getByRole('checkbox', { name: /Enable automatic translation/ }));

        expect(state.translation.updateSettings).toHaveBeenCalledWith({ enabled: true });

        await selectOption(screen.getByTestId('translation-outgoing').querySelector('.octane-select-trigger') as HTMLElement, 'Nederlands');

        expect(state.translation.updateSettings).toHaveBeenCalledWith({ outgoingTargetLanguage: 'nl' });

        fireEvent.click(screen.getByTestId('translation-refresh'));

        expect(state.translation.ensureSupportedLanguagesLoaded).toHaveBeenLastCalledWith(true);

        fireEvent.click(screen.getByTestId('handheld-page-back'));

        expect(CreateLinkEvent).toHaveBeenCalledWith('user-settings/show');
        expect(document.querySelector('.octane-handheld-translation')).toBeNull();
    });

    it('keeps the desktop window when not on a phone', () => {
        open();

        expect(document.querySelector('.translation-settings-window')).toBeTruthy();
        expect(document.querySelector('.octane-handheld-sheet')).toBeNull();
    });
});
