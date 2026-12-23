/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ handheld: false }));

vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => mocks.handheld }));

import { type IWiredUIWindowData, toWiredUIWindowData } from '../../../../api/wired/WiredUI';
import { WiredUIConfigurationView } from './WiredUIConfigurationView';

const setup = (initial: Partial<IWiredUIWindowData>, canWrite = true) => {
    const onSave = vi.fn();
    const onInvalid = vi.fn();

    render(
        <WiredUIConfigurationView
            canWrite={canWrite}
            initial={toWiredUIWindowData({ furniId: 4, ...initial })}
            saving={false}
            onClose={vi.fn()}
            onInvalid={onInvalid}
            onSave={onSave}
        />
    );

    return { onSave, onInvalid };
};

const save = () => fireEvent.click(screen.getByTestId('wired-ui-configuration-save'));

describe('WiredUIConfigurationView', () => {
    beforeEach(() => {
        mocks.handheld = false;
    });

    afterEach(() => cleanup());

    it('edits a dialog in its live preview and saves it', () => {
        const { onSave } = setup({ type: 0, body: 'Hello' });

        fireEvent.doubleClick(screen.getByTestId('wired-ui-edit-title'));
        fireEvent.change(screen.getByTestId('wired-ui-edit-title-input'), { target: { value: 'Welcome' } });
        fireEvent.keyDown(screen.getByTestId('wired-ui-edit-title-input'), { key: 'Enter' });

        fireEvent.change(screen.getByTestId('wired-ui-window-group'), { target: { value: 'Main Menu!' } });
        expect(screen.getByTestId('wired-ui-window-group')).toHaveValue('main_menu');

        save();

        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave.mock.calls[0][0]).toMatchObject({ furniId: 4, title: 'Welcome', body: 'Hello', windowGroup: 'main_menu' });
    });

    it('edits with a single tap on any touch screen, a tablet too', () => {
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse') || query.includes('hover: none') }));
        setup({ type: 0, body: 'Hello' });

        expect(screen.getByText('Tap the title, the message or a button text to edit it')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('wired-ui-edit-title'));
        expect(screen.getByTestId('wired-ui-edit-title-input')).toBeInTheDocument();
        vi.unstubAllGlobals();
    });

    it('cancels an edit with Escape', () => {
        setup({ type: 0, title: 'Old', body: 'Hello' });

        fireEvent.doubleClick(screen.getByTestId('wired-ui-edit-title'));
        fireEvent.change(screen.getByTestId('wired-ui-edit-title-input'), { target: { value: 'New' } });
        fireEvent.keyDown(screen.getByTestId('wired-ui-edit-title-input'), { key: 'Escape' });

        expect(screen.getByTestId('wired-ui-edit-title')).toHaveTextContent('Old');
    });

    it('refuses a draft the server would refuse, with its error code', () => {
        const { onSave, onInvalid } = setup({ type: 0, body: 'x'.repeat(2001) });

        save();

        expect(onSave).not.toHaveBeenCalled();
        expect(onInvalid).toHaveBeenCalledWith(3);
    });

    it('saves a dialog without a message', () => {
        const { onSave, onInvalid } = setup({ type: 0, body: '' });

        save();

        expect(onInvalid).not.toHaveBeenCalled();
        expect(onSave).toHaveBeenCalledTimes(1);
    });

    it('lets a warning add and drop its second button', () => {
        const { onSave } = setup({ type: 1, body: 'Careful' });

        fireEvent.click(screen.getByTestId('wired-ui-add-secondary'));
        save();
        expect(onSave.mock.calls[0][0].hasSecondary).toBe(true);

        fireEvent.click(screen.getByTestId('wired-ui-remove-secondary'));
        save();
        expect(onSave.mock.calls[1][0].hasSecondary).toBe(false);
    });

    it('keeps T off and WASD following the arrows in the keyboard editor', () => {
        const { onSave } = setup({ type: 3, keys: [38, 84, 87], bindWasd: true });
        const editor = screen.getByTestId('wired-ui-keyboard-editor');
        const keyButton = (code: number) => editor.querySelector(`[data-key="${code}"]`) as HTMLElement;

        expect(keyButton(84)).toBeDisabled();
        expect(keyButton(87)).toBeDisabled();

        fireEvent.click(keyButton(66));
        save();

        // T and W were stripped from the stored keys; B was added.
        expect(onSave.mock.calls[0][0].keys).toEqual([38, 66]);
    });

    it('edits the cutscene options and checks the window ID', () => {
        const { onSave, onInvalid } = setup({ type: 5 });

        fireEvent.change(screen.getByTestId('wired-ui-cutscene-options').querySelector('input') as HTMLElement, { target: { value: 'Yes' } });
        save();
        expect(onInvalid).toHaveBeenCalledWith(23);

        fireEvent.change(screen.getByTestId('wired-ui-cutscene-identifier'), { target: { value: 'Question 1' } });
        fireEvent.click(screen.getByTestId('wired-ui-cutscene-add'));
        fireEvent.change(screen.getByTestId('wired-ui-cutscene-options').querySelectorAll('li')[1].querySelector('input') as HTMLElement, {
            target: { value: 'No' }
        });
        save();

        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave.mock.calls[0][0]).toMatchObject({
            identifier: 'question_1',
            options: [
                { id: '', text: 'Yes' },
                { id: '', text: 'No' }
            ]
        });
    });

    it('is read-only without the right to change wired', () => {
        const { onSave } = setup({ type: 0, body: 'Hello' }, false);

        expect(screen.getByTestId('wired-ui-configuration-save')).toBeDisabled();
        save();
        expect(onSave).not.toHaveBeenCalled();
    });

    it('is a sheet with a bottom bar on a phone', () => {
        mocks.handheld = true;
        const { onSave } = setup({ type: 0, body: 'Hello' });

        save();
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('wired-ui-configuration-cancel')).toBeInTheDocument();
    });
});
