/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    setSourceTypes: vi.fn(),
    setVariableIds: vi.fn(),
    previewSample: vi.fn(() => Promise.resolve()),
    stopSamplePreview: vi.fn(),
    trigger: null as Record<string, unknown> | null,
    field: null as Record<string, unknown> | null,
    requiresFurni: -1
}));

vi.mock('../../../../api', () => ({
    GetImageIconUrlForProduct: () => null,
    localizeWithFallback: (_key: string, fallback: string, parameters: string[] = null, values: string[] = null) =>
        (parameters ?? []).reduce((text, name, index) => text.replace(`%${name}%`, values[index]), fallback),
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0, STUFF_SELECTION_OPTION_BY_ID: 1 }
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({
        trigger: mocks.trigger,
        setIntParams: mocks.setIntParams,
        setStringParam: mocks.setStringParam,
        setSourceTypes: mocks.setSourceTypes,
        setVariableIds: mocks.setVariableIds
    })
}));

vi.mock('../WiredSourcesSelector', () => ({
    WiredSourcesSelector: ({ furniTitle, usersTitle }: { furniTitle?: string; usersTitle?: string }) => <div>{furniTitle ?? usersTitle}</div>
}));

vi.mock('../WiredVariablePickerData', () => ({ getCustomVariableItemId: (token: string) => parseInt(token.split(':')[1] ?? '0', 10) || 0 }));

vi.mock('../WiredValueOrVariableField', () => ({
    normalizeWiredValueTarget: (value: number) => ([0, 1, -10, -20].includes(value) ? value : 0),
    wiredValueTargetKey: (value: number) => ({ 0: 'furni', 1: 'user', '-10': 'global', '-20': 'context' })[value] ?? 'furni',
    WiredValueOrVariableField: (props: Record<string, unknown>) => {
        mocks.field = props;

        return <div data-testid="sample-field">{String(props.literal)}</div>;
    }
}));

vi.mock('./WiredActionBaseView', () => ({
    WiredActionBaseView: ({
        children,
        footer,
        save,
        validate,
        requiresFurni
    }: PropsWithChildren<{ footer?: ReactNode; save: () => void; validate: () => boolean; requiresFurni: number }>) => {
        mocks.requiresFurni = requiresFurni;

        return (
            <div>
                {children}
                {footer}
                <button type="button" onClick={() => validate() && save()}>
                    Save box
                </button>
            </div>
        );
    }
}));

import { GetSoundManager } from '@octane/renderer';
import { WiredActionPlayTraxSoundView } from './WiredActionPlayTraxSoundView';

const field = () => mocks.field as Record<string, (value: unknown) => void> & Record<string, unknown>;

describe('WiredActionPlayTraxSoundView (85)', () => {
    beforeEach(() => {
        for (const mock of [mocks.setIntParams, mocks.setStringParam, mocks.setSourceTypes, mocks.setVariableIds, mocks.previewSample]) mock.mockClear();
        vi.mocked(GetSoundManager).mockReturnValue({
            musicController: { previewSample: mocks.previewSample, stopSamplePreview: mocks.stopSamplePreview }
        } as never);
    });

    afterEach(cleanup);

    it('opens a new box on pack 80, sample 1, the configured pack and everyone, with "n" as the variable', () => {
        mocks.trigger = { intData: [], stringData: '', variableIds: [] };
        render(<WiredActionPlayTraxSoundView />);

        expect(screen.getByTestId('wired-trax-pack-name').textContent).toBe('Trax pack 80');
        expect(screen.getByTestId('wired-trax-pack-source')).toBeDisabled();
        expect(screen.getByTestId('wired-trax-audience-source')).toBeDisabled();
        expect(field().holderTitle).toBe('wiredfurni.params.sources.merged.title.variables_reference');
        expect([field().min, field().max]).toEqual([1, 9]);

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([80, 0, 1, 0, 0, 0]);
        expect(mocks.setVariableIds).toHaveBeenCalledWith(['n']);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [0, 0], users: [0, 0] });
        expect(mocks.requiresFurni).toBe(0);
    });

    it('reads a custom pack furni, custom audience and a variable sample', () => {
        mocks.trigger = {
            intData: [3, 1, 4, -10, 1, 1],
            stringData: '',
            variableIds: ['custom:55'],
            furniSourceTypes: [100, 0],
            userSourceTypes: [200, 0]
        };
        render(<WiredActionPlayTraxSoundView />);

        expect(screen.getByTestId('wired-trax-pack-name').textContent).toBe('SnowStorm Theme');
        expect(screen.getByTestId('wired-trax-pack-source')).not.toBeDisabled();
        expect(screen.getByTestId('wired-trax-audience-source')).not.toBeDisabled();
        expect(mocks.requiresFurni).toBe(1);
        expect(field().isVariable).toBe(true);
        expect(field().target).toBe(-10);

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([3, 1, 4, -10, 1, 1]);
        expect(mocks.setVariableIds).toHaveBeenCalledWith(['room:55']);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [100, 0], users: [200, 0] });
    });

    it('picks a pack from the grid, previews a sample and uses it as the constant on the configured pack', () => {
        mocks.trigger = { intData: [1, 1, 2, 0, 1, 0], stringData: '', variableIds: ['custom:9'] };
        render(<WiredActionPlayTraxSoundView />);

        fireEvent.click(screen.getByTestId('wired-trax-pick-pack'));
        expect(screen.getByTestId('wired-trax-pack-picker').querySelectorAll('.octane-wired-trax__pack')).toHaveLength(74);
        fireEvent.click(screen.getByTestId('wired-trax-pack-81'));
        expect(screen.queryByTestId('wired-trax-pack-picker')).toBeNull();

        fireEvent.click(screen.getByTestId('wired-trax-preview-5'));
        expect(mocks.previewSample).toHaveBeenCalledWith(750);

        fireEvent.click(screen.getByTestId('wired-trax-use-sample'));
        fireEvent.click(screen.getByRole('radio', { name: 'Custom selection' }));
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([81, 0, 5, 0, 0, 1]);
        expect(mocks.setVariableIds).toHaveBeenCalledWith(['n']);
    });

    it('clamps a typed constant to 1..9', () => {
        mocks.trigger = { intData: [10, 0, 1, 0, 0, 0], stringData: '' };
        render(<WiredActionPlayTraxSoundView />);

        // The field reports the typed text; the save clamps it.
        act(() => field().onLiteralChange('15'));
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([10, 0, 9, 0, 0, 0]);
    });
});
