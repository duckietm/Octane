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

vi.mock('../WiredSourcesSelector', () => ({
    WiredSourcesSelector: ({ furniTitle, usersTitle }: { furniTitle?: string; usersTitle?: string }) => <div>{furniTitle ?? usersTitle ?? 'users'}</div>
}));

vi.mock('./WiredActionBaseView', () => ({
    WiredActionBaseView: ({ children, footer, save, requiresFurni }: PropsWithChildren<{ footer?: ReactNode; save: () => void; requiresFurni: number }>) => {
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

import { WiredActionGiveUserEffectSandboxView } from './WiredActionGiveUserEffectSandboxView';
import { WiredActionGiveUserEffectView } from './WiredActionGiveUserEffectView';

const resetMocks = () => {
    mocks.setIntParams.mockClear();
    mocks.setStringParam.mockClear();
    mocks.setSourceTypes.mockClear();
    mocks.requiresFurni = -1;
};

describe('WiredActionGiveUserEffectView (83)', () => {
    beforeEach(resetMocks);
    afterEach(cleanup);

    it('offers the server effects with "None" and the FX furni option after the 0, and saves [effect, 0]', () => {
        mocks.trigger = { intData: [], stringData: '', userEffectIds: [0, 13, 108], furniSourceTypes: [100], userSourceTypes: [0] };
        render(<WiredActionGiveUserEffectView />);

        const dropdown = screen.getByRole('combobox', { name: 'Select an effect:' });

        fireEvent.click(dropdown);
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['None', 'Use the selected effect furni', 'Effect 13', 'Effect 108']);
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

        selectOption(dropdown, 'Effect 108');
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([108, 0]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [100], users: [0] });
        expect(mocks.requiresFurni).toBe(0);
        expect(screen.getByTestId('wired-user-effect-fx-source')).toBeDisabled();
    });

    it('reads a box in FX mode, enables the FX furni and saves [0, 1]', () => {
        mocks.trigger = { intData: [13, 1], stringData: '', userEffectIds: [0, 13], furniSourceTypes: [100], userSourceTypes: [200] };
        render(<WiredActionGiveUserEffectView />);

        expect(screen.getByRole('combobox', { name: 'Select an effect:' }).textContent).toContain('Use the selected effect furni');
        expect(mocks.requiresFurni).toBe(1);
        expect(screen.getByTestId('wired-user-effect-fx-source')).not.toBeDisabled();
        expect(screen.getByText('wiredfurni.params.user_effect.fx_furniture')).toBeTruthy();

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([0, 1]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [100], users: [200] });
    });

    it('keeps a stored effect the server no longer lists', () => {
        mocks.trigger = { intData: [42, 0], stringData: '', userEffectIds: null };
        render(<WiredActionGiveUserEffectView />);
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([42, 0]);
    });
});

describe('WiredActionGiveUserEffectSandboxView (84)', () => {
    beforeEach(resetMocks);
    afterEach(cleanup);

    it('reads the effect id and clamps what is typed to 0..int max', () => {
        mocks.trigger = { intData: [187], stringData: '', userSourceTypes: [0] };
        render(<WiredActionGiveUserEffectSandboxView />);

        const input = screen.getByRole('spinbutton', { name: 'Effect ID:' }) as HTMLInputElement;

        expect(input.value).toBe('187');
        fireEvent.change(input, { target: { value: '-5' } });
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenLastCalledWith([0]);

        fireEvent.change(input, { target: { value: '99999999999' } });
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenLastCalledWith([2147483647]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [0] });
    });
});
