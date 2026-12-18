/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn(), handheld: false }));

vi.mock('../../../../api/octane/SendMessageComposer', () => ({ SendMessageComposer: mocks.send }));
vi.mock('../../../../hooks/handheld/useHandheldLayout', () => ({ useIsHandheld: () => mocks.handheld }));

import { useWiredUIStore } from '../../../../hooks/wired/wiredUIStore';
import { WiredUICutsceneView } from './WiredUICutsceneView';

const options = (count: number) => Array.from({ length: count }, (_, index) => ({ id: index === 1 ? 'second' : '', text: `Option ${index + 1}` }));

const show = (count: number) => {
    useWiredUIStore.getState().showWindow({ furniId: 3, type: 5, identifier: 'q1', options: options(count) });

    return useWiredUIStore.getState().windows[3];
};

describe('WiredUICutsceneView', () => {
    beforeEach(() => {
        useWiredUIStore.getState().reset();
        mocks.handheld = false;
    });

    afterEach(() => {
        cleanup();
        mocks.send.mockClear();
    });

    it('shows up to five options at once and sends the id or the position', () => {
        render(<WiredUICutsceneView window={show(5)} />);

        expect(screen.getByText('Choose an option:')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /^Option/ })).toHaveLength(5);
        expect(screen.queryByRole('button', { name: /Next/ })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Option 2' }));
        expect(mocks.send.mock.calls[0][0].getMessageArray()).toEqual([3, 1, 'second', '']);
    });

    it('pages more than five options four at a time', () => {
        render(<WiredUICutsceneView window={show(6)} />);

        expect(screen.getAllByRole('button', { name: /^Option/ })).toHaveLength(4);
        fireEvent.click(screen.getByRole('button', { name: /Next/ }));
        expect(screen.getAllByRole('button', { name: /^Option/ }).map((button) => button.textContent)).toEqual(['Option 5', 'Option 6']);

        fireEvent.click(screen.getByRole('button', { name: 'Option 6' }));
        expect(mocks.send.mock.calls[0][0].getMessageArray()).toEqual([3, 1, '6', '']);
    });

    it('is a bar with the same options on a phone', () => {
        mocks.handheld = true;
        render(<WiredUICutsceneView window={show(2)} />);

        expect(screen.getByTestId('handheld-wired-ui-cutscene')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /^Option/ })).toHaveLength(2);
    });
});
