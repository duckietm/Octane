/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn(), handheld: false }));

vi.mock('../../../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: mocks.send }));
vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => mocks.handheld }));

import { useWiredUIStore } from '../../../../hooks/wired/wiredUIStore';
import { WiredUIDialogView } from './WiredUIDialogView';

const showDialog = (patch: Record<string, unknown>) => {
    useWiredUIStore.getState().showWindow({ furniId: 7, body: 'Hello', ...patch });

    return useWiredUIStore.getState().windows[7];
};

describe('WiredUIDialogView', () => {
    beforeEach(() => {
        useWiredUIStore.getState().reset();
        mocks.handheld = false;
    });

    afterEach(() => {
        cleanup();
        mocks.send.mockClear();
    });

    it('shows the defaults of a confirmation and sends the pressed button', () => {
        render(<WiredUIDialogView window={showDialog({ type: 2 })} />);

        expect(screen.getByText('Confirmation')).toBeInTheDocument();
        expect(screen.getByTestId('wired-ui-dialog-body')).toHaveTextContent('Hello');
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

        expect(mocks.send).toHaveBeenCalledTimes(1);
        expect(mocks.send.mock.calls[0][0].getMessageArray()).toEqual([7, 1, 'primary', '']);
        // Nobody listens to the input, so the window closed itself.
        expect(useWiredUIStore.getState().windows[7].visible).toBe(false);
    });

    it('escapes the body text', () => {
        render(<WiredUIDialogView window={showDialog({ type: 0, body: '<img src=x onerror=alert(1)>' })} />);

        expect(screen.getByTestId('wired-ui-dialog-body').querySelector('img')).toBeNull();
    });

    it('locks the buttons while a listened input waits for the server', () => {
        useWiredUIStore.getState().applyEnvironment(['notification.primary'], false);
        showDialog({ type: 0, primaryLabel: 'Go' });
        useWiredUIStore.getState().beginInput(7, 'primary');

        render(<WiredUIDialogView window={useWiredUIStore.getState().windows[7]} />);

        expect(screen.getByRole('button', { name: 'Go' })).toBeDisabled();
    });

    it('is a centred card on a phone', () => {
        mocks.handheld = true;
        render(<WiredUIDialogView window={showDialog({ type: 1, title: 'Careful' })} />);

        expect(screen.getByTestId('handheld-wired-ui-dialog')).toBeInTheDocument();
        expect(screen.getByText('Careful')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
        expect(mocks.send.mock.calls[0][0].getMessageArray()).toEqual([7, 1, 'primary', '']);
    });
});
