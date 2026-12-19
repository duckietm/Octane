/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseHierarchicalOption } from '../../../../test-utils/chooseHierarchicalOption';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    trigger: null as { stringData: string; intData: number[]; uiInputOptions?: string[] | null } | null,
    validation: null as unknown
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger: mocks.trigger, setIntParams: mocks.setIntParams, setStringParam: mocks.setStringParam })
}));

vi.mock('../WiredUISourceRows', () => ({ hasWiredAdvancedSources: () => false, WiredUISourceRows: () => null }));

vi.mock('./WiredTriggerBaseView', () => ({
    WiredTriggerBaseView: ({ children, save, validate }: PropsWithChildren<{ save: () => void; validate: () => unknown }>) => (
        <div>
            {children}
            <button
                type="button"
                onClick={() => {
                    mocks.validation = validate();
                    if (mocks.validation === true) save();
                }}
            >
                Save box
            </button>
        </div>
    )
}));

import { WiredTriggerUIInputView } from './WiredTriggerUIInputView';

const OFFERED = ['notification.primary', 'notification.close', 'keyboard.key_space', 'keyboard.key_a', 'cutscene.q1.yes'];

describe('WiredTriggerUIInputView', () => {
    beforeEach(() => {
        mocks.setIntParams.mockClear();
        mocks.setStringParam.mockClear();
        mocks.validation = null;
    });

    afterEach(cleanup);

    it('picks inputs from the offered windows and stores them joined with a tab', () => {
        mocks.trigger = { stringData: '', intData: [], uiInputOptions: OFFERED };
        render(<WiredTriggerUIInputView />);

        chooseHierarchicalOption(screen.getByTestId('wired-ui-input-0'), 'notification', 'primary');
        fireEvent.click(screen.getByTestId('wired-ui-input-add'));
        chooseHierarchicalOption(screen.getByTestId('wired-ui-input-1'), 'cutscene', 'q1', 'yes');
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.validation).toBe(true);
        expect(mocks.setStringParam).toHaveBeenCalledWith('notification.primary\tcutscene.q1.yes');
        expect(mocks.setIntParams).toHaveBeenCalledWith([]);
    });

    it('refuses an empty row or a repeated input', () => {
        mocks.trigger = { stringData: 'notification.primary\tnotification.primary', intData: [] };
        render(<WiredTriggerUIInputView />);

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.validation).toBe('Choose a different input for every row, up to 10.');
        expect(mocks.setStringParam).not.toHaveBeenCalled();
    });

    it('stops adding rows at ten', () => {
        mocks.trigger = { stringData: Array.from({ length: 9 }, (_, index) => `keyboard.key_${index}`).join('\t'), intData: [], uiInputOptions: null };
        render(<WiredTriggerUIInputView />);

        fireEvent.click(screen.getByTestId('wired-ui-input-add'));

        expect(screen.getByTestId('wired-ui-input-9')).toBeInTheDocument();
        expect(screen.queryByTestId('wired-ui-input-add')).toBeNull();
    });
});
