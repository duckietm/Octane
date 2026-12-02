import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../state/handheldStore';

const h = vi.hoisted(() => ({ sent: [] as { args: unknown[] }[] }));

vi.mock('@octane/renderer', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    WiredLabelSaveSettingsComposer: class {
        args: unknown[];
        constructor(...args: unknown[]) {
            this.args = args;
        }
    }
}));
vi.mock('../../../../api', async () => ({
    ...(await vi.importActual<typeof import('../../../../api')>('../../../../api')),
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: (composer: { args: unknown[] }) => h.sent.push(composer)
}));

const { WIRED_LABEL_COLORS } = await import('@octane/renderer');
const { WiredLabelSettingsView } = await import('./WiredLabelSettingsView');
const { HandheldWiredLabelSettingsView } = await import('./HandheldWiredLabelSettingsView');

const label = (overrides = {}) => ({ furnitureId: 55, color: WIRED_LABEL_COLORS[2], visibility: 1, alwaysOpen: false, ...overrides }) as never;
const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

afterEach(() => {
    cleanup();
    h.sent.length = 0;
    act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
});

describe('WiredLabelSettingsView on a phone', () => {
    it('keeps the desktop window off the phone', () => {
        render(<WiredLabelSettingsView label={label()} onClose={() => undefined} />);

        expect(document.querySelector('.octane-wired-label-settings')).not.toBeNull();
        expect(screen.queryByTestId('handheld-wired-label-settings')).toBeNull();
    });

    it('shows a centred card with the label values and saves the picked ones', () => {
        const onClose = vi.fn();

        phone();
        render(<WiredLabelSettingsView label={label()} onClose={onClose} />);

        expect(screen.getByRole('dialog', { name: 'Label settings' })).not.toBeNull();
        expect(document.querySelector('.octane-wired-label-settings')).toBeNull();
        expect(screen.getByRole('button', { name: 'Green' }).getAttribute('aria-pressed')).toBe('true');
        expect(screen.getByRole('radio', { name: 'Users with Wired inspection rights' }).getAttribute('aria-checked')).toBe('true');

        const alwaysOpen = screen.getByRole('checkbox', { name: 'Keep this label always open' });

        // Only a label everyone sees can stay open.
        expect(alwaysOpen.getAttribute('aria-disabled')).toBe('true');

        fireEvent.click(screen.getByRole('button', { name: 'Red' }));
        expect(screen.getByRole('button', { name: 'Red' }).getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(screen.getByRole('radio', { name: 'Everyone' }));
        expect(screen.getByRole('checkbox', { name: 'Keep this label always open' }).getAttribute('aria-disabled')).not.toBe('true');

        fireEvent.click(screen.getByRole('checkbox', { name: 'Keep this label always open' }));
        fireEvent.click(screen.getByRole('button', { name: 'Ready' }));

        expect(h.sent[0].args).toEqual([55, WIRED_LABEL_COLORS[5], 0, true]);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes without saving from Cancel and the round button', () => {
        const onClose = vi.fn();

        phone();
        render(<WiredLabelSettingsView label={label()} onClose={onClose} />);

        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));

        expect(onClose).toHaveBeenCalledTimes(2);
        expect(h.sent).toHaveLength(0);
    });
});

describe('HandheldWiredLabelSettingsView', () => {
    it('hands every change to its handlers', () => {
        const props = {
            colors: [
                { index: 0, label: 'Blue', css: '#414a80' },
                { index: 1, label: 'Teal', css: '#28766f' }
            ],
            colorIndex: 0,
            onColor: vi.fn(),
            visibilityOptions: [
                { value: 0, label: 'Everyone' },
                { value: 1, label: 'Inspectors' }
            ],
            visibility: 0,
            onVisibility: vi.fn(),
            canAlwaysOpen: true,
            alwaysOpen: false,
            onAlwaysOpen: vi.fn(),
            onSave: vi.fn(),
            onClose: vi.fn()
        };

        render(<HandheldWiredLabelSettingsView {...props} />);

        fireEvent.click(screen.getByRole('button', { name: 'Teal' }));
        expect(props.onColor).toHaveBeenCalledWith(1);

        fireEvent.click(screen.getByRole('radio', { name: 'Inspectors' }));
        expect(props.onVisibility).toHaveBeenCalledWith(1);

        fireEvent.click(screen.getByRole('checkbox', { name: 'Keep this label always open' }));
        expect(props.onAlwaysOpen).toHaveBeenCalledWith(true);

        fireEvent.click(screen.getByTestId('wired-label-ready'));
        expect(props.onSave).toHaveBeenCalled();

        fireEvent.click(screen.getByTestId('wired-label-cancel'));
        expect(props.onClose).toHaveBeenCalled();
    });
});
