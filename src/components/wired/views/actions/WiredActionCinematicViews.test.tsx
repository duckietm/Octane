/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { numberInputText } from '../../../../test-utils/numberInputText';
import { selectOption } from '../../../../test-utils/selectOption';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    setSourceTypes: vi.fn(),
    setVariableIds: vi.fn(),
    trigger: null as Record<string, unknown> | null,
    baseProps: null as Record<string, unknown> | null
}));

vi.mock('../../../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    LocalizeText: (key: string) => key,
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0, STUFF_SELECTION_OPTION_BY_ID: 1 }
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({
        trigger: mocks.trigger,
        setIntParams: mocks.setIntParams,
        setStringParam: mocks.setStringParam,
        setSourceTypes: mocks.setSourceTypes,
        setVariableIds: mocks.setVariableIds
    }),
    useWiredTools: () => ({ userVariableDefinitions: [] })
}));

vi.mock('../WiredSourcesSelector', () => ({
    FURNI_SOURCES: [{ value: 100, label: 'furni.100' }],
    USER_SOURCES: [{ value: 0, label: 'users.0' }],
    getServerSlotSources: (_trigger: unknown, _category: string, _slot: number, fallback: unknown[]) => fallback,
    sortWiredSourceOptions: (options: unknown[]) => options,
    useAvailableUserSources: (_trigger: unknown, options: unknown[]) => options,
    WiredSourcesSelector: ({ usersTitle, userSource }: { usersTitle?: string; userSource?: number }) => (
        <div data-testid="users-row" data-value={userSource}>
            {usersTitle ?? 'users-default'}
        </div>
    )
}));

vi.mock('../WiredFurniSelectionSourceRow', () => ({
    WiredFurniSelectionSourceRow: ({ title, headerContent, value }: { title: string; headerContent: ReactNode; value: number }) => (
        <div data-testid="merged-row" data-value={value}>
            {title}
            {headerContent}
        </div>
    )
}));

vi.mock('../WiredValueOrVariableField', () => ({
    customVariablePickerEntries: () => [],
    normalizeWiredValueTarget: (value: number) => value,
    wiredValueTargetKey: (value: number) => (value === 1 ? 'user' : value === -10 ? 'global' : value === -20 ? 'context' : 'furni'),
    WiredValueOrVariableField: ({
        label,
        literal,
        isVariable,
        onLiteralChange,
        onIsVariableChange
    }: {
        label: string;
        literal: string;
        isVariable: boolean;
        onLiteralChange: (value: string) => void;
        onIsVariableChange: (value: boolean) => void;
    }) => (
        <div>
            <input aria-label={label} value={literal} onChange={(event) => onLiteralChange(event.target.value)} />
            <button type="button" onClick={() => onIsVariableChange(!isVariable)}>
                {`${label} variable`}
            </button>
        </div>
    )
}));

vi.mock('../WiredVariablePicker', () => ({
    WiredVariablePicker: ({ selectedToken, onSelect }: { selectedToken: string; onSelect: (entry: { token: string }) => void }) => (
        <button type="button" data-testid="variable-picker" data-token={selectedToken} onClick={() => onSelect({ token: 'custom:9' })}>
            pick variable
        </button>
    )
}));

vi.mock('./WiredActionBaseView', () => ({
    WiredActionBaseView: (props: PropsWithChildren<{ footer?: ReactNode; save: () => void }>) => {
        mocks.baseProps = props as unknown as Record<string, unknown>;

        return (
            <div>
                {props.children}
                {props.footer}
                <button type="button" onClick={props.save}>
                    Save box
                </button>
            </div>
        );
    }
}));

import { WiredActionCinematicCloseSpeechView } from './WiredActionCinematicCloseSpeechView';
import { WiredActionCinematicControlView } from './WiredActionCinematicControlView';
import { WiredActionCinematicDarknessView } from './WiredActionCinematicDarknessView';
import { WiredActionCinematicFollowView } from './WiredActionCinematicFollowView';
import { WiredActionCinematicFxView } from './WiredActionCinematicFxView';
import { WiredActionCinematicMoveView } from './WiredActionCinematicMoveView';
import { WiredActionCinematicShakeView } from './WiredActionCinematicShakeView';
import { WiredActionCinematicSpeechView } from './WiredActionCinematicSpeechView';
import { WiredActionCinematicStopView } from './WiredActionCinematicStopView';
import { WiredActionCinematicZoomView } from './WiredActionCinematicZoomView';

const save = () => fireEvent.click(screen.getByText('Save box'));
const number = (testId: string) => screen.getByTestId(testId) as HTMLInputElement;
const check = (name: string) => screen.getByRole('checkbox', { name });
const type = (testId: string, value: string) => {
    const input = number(testId);

    fireEvent.change(input, { target: { value } });
    fireEvent.blur(input);
};

beforeEach(() => {
    for (const mock of [mocks.setIntParams, mocks.setStringParam, mocks.setSourceTypes, mocks.setVariableIds]) mock.mockClear();
    mocks.baseProps = null;
});

afterEach(cleanup);

describe('WiredActionCinematicControlView (76)', () => {
    it('opens on the defaults and saves the viewers', () => {
        mocks.trigger = { intData: [], stringData: '', userSourceTypes: [200] };
        render(<WiredActionCinematicControlView />);

        expect(screen.getByText('wiredfurni.params.cinematic.viewers')).toBeTruthy();
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([0, 0, 0, 200, 800, 0, 0, 0, 0, 0]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [200] });
    });

    it('reads a stored box, keeps the chat bar under keep speech', () => {
        mocks.trigger = { intData: [1, 1, 1, 350, 1200, 1, 1, 1, 1, 1], stringData: '', userSourceTypes: [0] };
        render(<WiredActionCinematicControlView />);

        expect(check('Chat bar stays active')).toHaveAttribute('aria-checked', 'true');
        expect(number('wired-cinematic-initial-zoom').value).toBe(numberInputText(3.5));

        fireEvent.click(check('Keep speech bubbles in the room visible'));
        expect(check('Chat bar stays active')).toHaveAttribute('aria-disabled', 'true');
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([1, 0, 1, 350, 1200, 1, 1, 0, 1, 1]);
    });
});

describe('WiredActionCinematicStopView (70)', () => {
    it('reads and writes the zoom back and the stop effects option', () => {
        mocks.trigger = { intData: [400, 0], stringData: '', userSourceTypes: [0] };
        render(<WiredActionCinematicStopView />);

        expect(number('wired-cinematic-zoom-back').value).toBe('400');
        fireEvent.click(check('Stop all camera effects that do not need camera control'));
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([400, 1]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [0] });
    });
});

describe('WiredActionCinematicShakeView (71)', () => {
    it('clamps the strength to 1-20', () => {
        mocks.trigger = { intData: [2000, 30], stringData: '', userSourceTypes: [0] };
        render(<WiredActionCinematicShakeView />);

        expect(number('wired-cinematic-shake-strength').value).toBe('20');
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([2000, 20]);
    });
});

describe('WiredActionCinematicMoveView (72)', () => {
    it('reads the easing and the user target, saves furni [target] users [viewers, target]', () => {
        mocks.trigger = { intData: [900, 3, 1], stringData: '', furniSourceTypes: [200], userSourceTypes: [201, 11] };
        render(<WiredActionCinematicMoveView />);

        expect(screen.getByText('Camera target')).toBeTruthy();
        expect(screen.getByTestId('merged-row').dataset.value).toBe('11');

        selectOption(screen.getByRole('combobox', { name: 'Camera movement' }), 'Ease in and out');
        fireEvent.click(screen.getByTestId('wired-cinematic-move-target-furni'));
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([900, 4, 0]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [200], users: [201, 11] });
        expect(mocks.baseProps?.requiresFurni).toBe(0);
    });

    it('lets picked target furni be selected', () => {
        mocks.trigger = { intData: [800, 1, 0], stringData: '', furniSourceTypes: [100], userSourceTypes: [0, 0] };
        render(<WiredActionCinematicMoveView />);

        expect(mocks.baseProps?.requiresFurni).toBe(1);
    });
});

describe('WiredActionCinematicFollowView (73) and CloseSpeechView (86)', () => {
    it('follow saves the target kind', () => {
        mocks.trigger = { intData: [0], stringData: '', furniSourceTypes: [0], userSourceTypes: [0, 200] };
        render(<WiredActionCinematicFollowView />);

        fireEvent.click(screen.getByTestId('wired-cinematic-follow-target-user'));
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([1]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [0], users: [0, 200] });
    });

    it('close speech names the speakers', () => {
        mocks.trigger = { intData: [1], stringData: '', furniSourceTypes: [0], userSourceTypes: [0, 0] };
        render(<WiredActionCinematicCloseSpeechView />);

        expect(screen.getByText('Speakers')).toBeTruthy();
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([1]);
    });
});

describe('WiredActionCinematicZoomView (74)', () => {
    it('shows the zoom with precision 2 and stores it ×100', () => {
        mocks.trigger = { intData: [300, 150], stringData: '', userSourceTypes: [0] };
        render(<WiredActionCinematicZoomView />);

        expect(number('wired-cinematic-zoom').value).toBe(numberInputText(1.5));
        type('wired-cinematic-zoom', '4.25');
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([300, 425]);
    });
});

describe('WiredActionCinematicFxView (75)', () => {
    it('offers stay active for the types that may, warns for those that need control', () => {
        mocks.trigger = { intData: [1, 0, 40], stringData: '', userSourceTypes: [0] };
        render(<WiredActionCinematicFxView />);

        expect(screen.getByTestId('wired-cinematic-fx-stay')).toHaveAttribute('aria-checked', 'true');
        expect(screen.queryByTestId('wired-cinematic-fx-warning')).toBeNull();
        save();
        expect(mocks.setIntParams).toHaveBeenLastCalledWith([1, 0, 40, 0]);

        selectOption(screen.getByRole('combobox', { name: 'Effect' }), 'Blind / Flash');
        expect(screen.getByTestId('wired-cinematic-fx-warning')).toBeTruthy();
        expect(screen.queryByTestId('wired-cinematic-fx-stay')).toBeNull();
        save();
        expect(mocks.setIntParams).toHaveBeenLastCalledWith([3, 1000, 40, 0]);
    });

    it('adds the camera shake only to shock and hides the settings for clear', () => {
        mocks.trigger = { intData: [5, 3000, 60, 1], stringData: '', userSourceTypes: [0] };
        render(<WiredActionCinematicFxView />);

        expect(check('Add camera shake')).toHaveAttribute('aria-checked', 'true');
        save();
        expect(mocks.setIntParams).toHaveBeenLastCalledWith([5, 3000, 60, 1]);

        selectOption(screen.getByRole('combobox', { name: 'Effect' }), 'Clear effects');
        expect(screen.queryByTestId('wired-cinematic-fx-strength')).toBeNull();
    });
});

describe('WiredActionCinematicDarknessView (79)', () => {
    it('reads and writes every param, the variables and the four merged slots', () => {
        mocks.trigger = {
            intData: [0, 1, 40, -10, 0, 5, 0, 2, 1, 1, 1],
            stringData: '',
            variableIds: ['room:7'],
            furniSourceTypes: [0, 0, 100],
            userSourceTypes: [200, 0, 0, 11]
        };
        render(<WiredActionCinematicDarknessView />);

        expect(screen.getByText('Spot target (max. 1)')).toBeTruthy();
        expect(screen.getByTestId('wired-cinematic-darkness-shape-2')).toHaveAttribute('aria-checked', 'true');

        fireEvent.change(screen.getByRole('textbox', { name: 'Flashlight radius (tiles)' }), { target: { value: '9' } });
        fireEvent.click(screen.getByTestId('wired-cinematic-darkness-edge-2'));
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([0, 1, 40, -10, 0, 9, 0, 2, 2, 1, 1]);
        expect(mocks.setVariableIds).toHaveBeenCalledWith(['room:7']);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [0, 0, 100], users: [200, 0, 0, 11] });
    });

    it('disables the light, shape, edge and spot when switching off', () => {
        mocks.trigger = { intData: [], stringData: '', furniSourceTypes: [0, 0, 100], userSourceTypes: [0, 0, 0, 0] };
        render(<WiredActionCinematicDarknessView />);

        expect(mocks.baseProps?.requiresFurni).toBe(1);
        fireEvent.click(screen.getByTestId('wired-cinematic-darkness-off'));

        expect(screen.getByTestId('wired-cinematic-darkness-light')).toBeDisabled();
        expect(screen.getByTestId('wired-cinematic-darkness-spot')).toBeDisabled();
        expect(mocks.baseProps?.requiresFurni).toBe(0);
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]);
        expect(mocks.setVariableIds).toHaveBeenCalledWith([]);
    });
});

describe('WiredActionCinematicSpeechView (80)', () => {
    it('reads and writes the message, params, variables and sources', () => {
        mocks.trigger = {
            intData: [1, 1, 5000, 1, 0, 1000, 1, 0, 3, 0, 1, 0b00011],
            stringData: 'Hello there',
            variableIds: ['user:4'],
            furniSourceTypes: [0, 0],
            userSourceTypes: [200, 11, 0]
        };
        render(<WiredActionCinematicSpeechView />);

        expect(mocks.baseProps?.widthModifier).toBe(1.5);
        expect((screen.getByTestId('wired-cinematic-speech-text') as HTMLTextAreaElement).value).toBe('Hello there');
        expect(screen.getByTestId('variable-picker').dataset.token).toBe('custom:4');

        fireEvent.change(screen.getByTestId('wired-cinematic-speech-text'), { target: { value: 'y'.repeat(450) } });
        fireEvent.click(check('Closed by wired'));
        fireEvent.click(screen.getByTestId('variable-picker'));
        save();

        expect(mocks.setStringParam).toHaveBeenCalledWith('y'.repeat(400));
        expect(mocks.setIntParams).toHaveBeenCalledWith([1, 1, 5000, 1, 0, 1000, 1, 0, 3, 0, 1, 0b01011]);
        expect(mocks.setVariableIds).toHaveBeenCalledWith(['user:9']);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [0, 0], users: [200, 11, 0] });
    });

    it('drops the operand for an operator that needs none', () => {
        mocks.trigger = { intData: [0, 0, 4000, 0, 0, 1000, 0, 1, 5, 0, 0, 1], stringData: 'x', furniSourceTypes: [], userSourceTypes: [] };
        render(<WiredActionCinematicSpeechView />);

        expect(screen.getByRole('textbox', { name: 'Reference value' })).toBeTruthy();
        selectOption(screen.getByRole('combobox', { name: 'Operation' }), 'Absolute value');
        expect(screen.queryByRole('textbox', { name: 'Reference value' })).toBeNull();
        save();

        expect(mocks.setIntParams).toHaveBeenCalledWith([0, 0, 4000, 0, 0, 1000, 60, 0, 5, 0, 0, 1]);
        // No sources and no picks: the speakers come from the trigger, nothing to pick.
        expect(mocks.baseProps?.requiresFurni).toBe(0);
    });
});
