import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../state/handheldStore';
import { FirstLoginSetupView } from './FirstLoginSetupView';
import { HandheldFirstLoginSetupView } from './HandheldFirstLoginSetupView';

const setup = vi.hoisted(() => ({
    isVisible: true,
    templates: [{ templateId: 3, title: 'Loft', description: 'A cosy loft', thumbnail: '' }],
    dismiss: vi.fn(),
    finish: vi.fn()
}));
const createLinkEvent = vi.hoisted(() => vi.fn());

vi.mock('../../hooks/session/useFirstLoginSetup', () => ({ useFirstLoginSetup: () => setup }));
vi.mock('../../hooks/session/useSessionSnapshots', () => ({ useUserDataSnapshot: () => ({ figure: 'hd-180-1' }) }));
vi.mock('@octane/renderer', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), CreateLinkEvent: createLinkEvent }));
vi.mock('../../common', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    LayoutAvatarImageView: (props: { figure: string }) => <i data-figure={props.figure} data-testid="avatar" />
}));

/** The sheet's round close button (its label is the hotel's `generic.close` text, empty without texts). */
const closeButton = () => document.querySelector<HTMLButtonElement>('.octane-handheld-sheet__caption-button.is-close');

const phone = () => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));

describe('first login setup on a phone', () => {
    beforeEach(() => {
        setup.isVisible = true;
        for (const spy of [setup.finish, setup.dismiss, createLinkEvent]) spy.mockClear();
    });

    afterEach(() => {
        cleanup();
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    it('renders every action of the twin and hands each to its handler', () => {
        const handlers = { onSelect: vi.fn(), onChangeLook: vi.fn(), onDone: vi.fn(), onClose: vi.fn() };

        render(<HandheldFirstLoginSetupView figure="hd-1" selectedTemplateId={null} templates={setup.templates} {...handlers} />);

        expect(screen.getByTestId('avatar')).toHaveAttribute('data-figure', 'hd-1');
        expect(screen.getAllByRole('radio')[0]).toHaveAttribute('aria-checked', 'true');

        fireEvent.click(screen.getByText('Loft'));
        expect(handlers.onSelect).toHaveBeenCalledWith(3);

        fireEvent.click(screen.getByRole('button', { name: 'Change my look' }));
        expect(handlers.onChangeLook).toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Done' }));
        expect(handlers.onDone).toHaveBeenCalled();

        fireEvent.click(closeButton());
        expect(handlers.onClose).toHaveBeenCalled();
    });

    it('takes the phone branch and keeps the answer, the look link and the dismiss of the desktop', () => {
        phone();
        render(<FirstLoginSetupView />);

        expect(screen.getByTestId('handheld-first-login')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Change my look' }));
        expect(createLinkEvent).toHaveBeenCalledWith('avatar-editor/show');

        fireEvent.click(screen.getByText('Loft'));
        fireEvent.click(screen.getByRole('button', { name: 'Done' }));
        expect(setup.finish).toHaveBeenCalledWith(3);

        fireEvent.click(closeButton());
        expect(setup.dismiss).toHaveBeenCalled();
    });

    it('keeps the desktop window when not on a phone', () => {
        render(<FirstLoginSetupView />);

        expect(screen.queryByTestId('handheld-first-login')).toBeNull();
        expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    });
});
