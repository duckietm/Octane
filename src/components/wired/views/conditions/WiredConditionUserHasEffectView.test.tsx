/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectOption } from '../../../../test-utils/selectOption';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    setSourceTypes: vi.fn(),
    trigger: null as Record<string, unknown> | null,
    requiresFurni: -1
}));

vi.mock('../../../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    LocalizeText: (key: string) => key,
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0, STUFF_SELECTION_OPTION_BY_ID: 1 }
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger: mocks.trigger, setIntParams: mocks.setIntParams, setStringParam: mocks.setStringParam, setSourceTypes: mocks.setSourceTypes })
}));

vi.mock('../WiredSourcesSelector', () => ({ WiredSourcesSelector: () => <div>sources</div> }));

vi.mock('./WiredConditionBaseView', () => ({
    WiredConditionBaseView: ({ children, footer, save, requiresFurni }: PropsWithChildren<{ footer?: ReactNode; save: () => void; requiresFurni: number }>) => {
        mocks.requiresFurni = requiresFurni;

        return (
            <div>
                {children}
                {footer}
                <button type="button" onClick={save}>
                    Save box
                </button>
            </div>
        );
    }
}));

import { WiredConditionUserHasEffectView } from './WiredConditionUserHasEffectView';

describe('WiredConditionUserHasEffectView (49 / 52)', () => {
    beforeEach(() => {
        mocks.setIntParams.mockClear();
        mocks.setSourceTypes.mockClear();
    });

    afterEach(cleanup);

    it('has no usage info and switches to FX mode, which picks the FX furni', () => {
        mocks.trigger = { intData: [13, 0], stringData: '', userEffectIds: [0, 13], furniSourceTypes: [100], userSourceTypes: [0] };
        render(<WiredConditionUserHasEffectView />);

        expect(screen.queryByText(/take priority over the WIRED effect/)).toBeNull();
        expect(mocks.requiresFurni).toBe(0);

        selectOption(screen.getByRole('combobox', { name: 'Select an effect:' }), 'Use the selected effect furni');
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.requiresFurni).toBe(1);
        expect(mocks.setIntParams).toHaveBeenCalledWith([0, 1]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [100], users: [0] });
    });

    it('saves "None" as [0, 0]', () => {
        mocks.trigger = { intData: [13, 0], stringData: '', userEffectIds: [0, 13] };
        render(<WiredConditionUserHasEffectView />);

        selectOption(screen.getByRole('combobox', { name: 'Select an effect:' }), 'None');
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([0, 0]);
    });
});
