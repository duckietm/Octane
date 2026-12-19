/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectOption } from '../../../../test-utils/selectOption';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    trigger: null as { intData: number[]; stringData: string; contextMenuOptions?: Array<{ id: number; buttonId: string; userMenu: boolean }> | null } | null
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger: mocks.trigger, setIntParams: mocks.setIntParams, setStringParam: mocks.setStringParam })
}));

vi.mock('./WiredTriggerBaseView', () => ({
    WiredTriggerBaseView: ({ children, save }: PropsWithChildren<{ save: () => void }>) => (
        <div>
            {children}
            <button type="button" onClick={save}>
                Save box
            </button>
        </div>
    )
}));

import { WiredTriggerClickContextMenuView } from './WiredTriggerClickContextMenuView';

const OPTIONS = [
    { id: 3, buttonId: 'open', userMenu: true },
    { id: 4, buttonId: 'lamp', userMenu: false },
    { id: 5, buttonId: 'wave', userMenu: true },
    { id: 6, buttonId: 'open', userMenu: false }
];

describe('WiredTriggerClickContextMenuView (trigger 35)', () => {
    beforeEach(() => {
        mocks.setIntParams.mockClear();
        mocks.setStringParam.mockClear();
    });

    afterEach(cleanup);

    it('lists the user menu buttons and saves [menuType] and the button id', () => {
        mocks.trigger = { intData: [1], stringData: '', contextMenuOptions: OPTIONS };
        render(<WiredTriggerClickContextMenuView />);

        fireEvent.click(screen.getByTestId('wired-click-context-menu-button'));
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Not set', 'open', 'wave']);
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

        selectOption(screen.getByTestId('wired-click-context-menu-button'), 'wave');
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([1]);
        expect(mocks.setStringParam).toHaveBeenCalledWith('wave');
    });

    it('keeps the button when the other menu type has it, else falls back to not set', () => {
        mocks.trigger = { intData: [1], stringData: 'open', contextMenuOptions: OPTIONS };
        render(<WiredTriggerClickContextMenuView />);

        fireEvent.click(screen.getByTestId('wired-click-context-menu-type-0'));
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenLastCalledWith([0]);
        expect(mocks.setStringParam).toHaveBeenLastCalledWith('open');

        selectOption(screen.getByTestId('wired-click-context-menu-button'), 'lamp');
        fireEvent.click(screen.getByTestId('wired-click-context-menu-type-1'));
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenLastCalledWith([1]);
        expect(mocks.setStringParam).toHaveBeenLastCalledWith('');
    });

    it('saves an empty id while nothing is set, also when the server sent no list', () => {
        mocks.trigger = { intData: [], stringData: 'gone', contextMenuOptions: null };
        render(<WiredTriggerClickContextMenuView />);

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([1]);
        expect(mocks.setStringParam).toHaveBeenCalledWith('');
    });
});
