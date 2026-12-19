/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectOption } from '../../../../test-utils/selectOption';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    setVariableIds: vi.fn(),
    setSourceTypes: vi.fn(),
    trigger: null as {
        intData: number[];
        stringData: string;
        variableIds?: string[];
        userSourceTypes?: number[];
    } | null,
    validation: null as unknown
}));

const variable = (itemId: number, name: string, hasValue = true, requiresExecutionContext = false) => ({
    itemId,
    name,
    availability: 0,
    hasValue,
    isReadOnly: false,
    variableType: 0,
    requiresExecutionContext
});

vi.mock('../../../../hooks', () => ({
    useWired: () => ({
        trigger: mocks.trigger,
        setIntParams: mocks.setIntParams,
        setStringParam: mocks.setStringParam,
        setVariableIds: mocks.setVariableIds,
        setSourceTypes: mocks.setSourceTypes
    }),
    useWiredTools: () => ({
        userVariableDefinitions: [variable(12, 'coins'), variable(13, 'flag', false), variable(14, 'pointer', true, true)],
        furniVariableDefinitions: [variable(20, 'charge')],
        roomVariableDefinitions: [variable(40, 'round')]
    })
}));

// The picker: one button per selectable entry.
vi.mock('../WiredVariablePicker', () => ({
    WiredVariablePicker: ({
        entries,
        onSelect
    }: {
        entries: Array<{ token: string; label: string; selectable: boolean }>;
        onSelect: (entry: unknown) => void;
    }) => (
        <div>
            {entries
                .filter((entry) => entry.selectable && entry.token.startsWith('custom:'))
                .map((entry) => (
                    <button key={entry.token} type="button" onClick={() => onSelect(entry)}>
                        {`pick ${entry.label}`}
                    </button>
                ))}
        </div>
    )
}));

vi.mock('./WiredExtraBaseView', () => ({
    WiredExtraBaseView: ({ children, save, validate }: PropsWithChildren<{ save: () => void; validate: () => unknown }>) => (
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

import { WiredExtraContextMenuItemView } from './WiredExtraContextMenuItemView';

const savedInts = () => {
    const ints = new Array(50).fill(0);

    ints[0] = 1;
    ints.splice(1, 7, 1, 2, 1, 5, 0, 5, -10);
    for (const offset of [8, 15, 22, 29, 36]) {
        ints[offset + 2] = 1;
        ints[offset + 3] = 1;
        ints[offset + 6] = -10;
    }
    ints.splice(43, 7, 1, 1, 1, 0, 1, 4, 0);

    return ints;
};

const saved = () => ({
    intParams: mocks.setIntParams.mock.calls.at(-1)?.[0] as number[],
    stringParam: mocks.setStringParam.mock.calls.at(-1)?.[0] as string,
    variableIds: mocks.setVariableIds.mock.calls.at(-1)?.[0] as string[],
    sources: mocks.setSourceTypes.mock.calls.at(-1)?.[0] as { furni: number[]; users: number[] }
});

describe('WiredExtraContextMenuItemView (add-on 2004)', () => {
    beforeEach(() => {
        for (const fn of [mocks.setIntParams, mocks.setStringParam, mocks.setVariableIds, mocks.setSourceTypes]) fn.mockClear();
        mocks.validation = null;
    });

    afterEach(cleanup);

    it('reads a saved box and saves it back unchanged', () => {
        const users = new Array(12).fill(0);

        users[0] = 11;
        mocks.trigger = {
            intData: savedInts(),
            stringData: 'open_door\tOpen the door',
            variableIds: ['user:12', ...new Array(11).fill('n')],
            userSourceTypes: users
        };
        render(<WiredExtraContextMenuItemView />);

        expect(screen.getByTestId('wired-context-menu-button-id')).toHaveValue('open_door');
        expect(screen.getByTestId('wired-context-menu-button-text')).toHaveValue('Open the door');
        expect(screen.getByTestId('wired-context-menu-visibility-edit-0')).toHaveTextContent('coins >= 5');
        expect(screen.queryByTestId('wired-context-menu-visibility-edit-1')).toBeNull();

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.validation).toBe(true);
        expect(saved().intParams).toEqual(savedInts());
        expect(saved().stringParam).toBe('open_door\tOpen the door');
        expect(saved().variableIds).toEqual(['user:12', ...new Array(11).fill('n')]);
        expect(saved().sources).toEqual({ furni: new Array(12).fill(0), users });
    });

    it('lower-cases the button id and turns spaces into underscores', () => {
        mocks.trigger = { intData: [], stringData: '' };
        render(<WiredExtraContextMenuItemView />);

        fireEvent.change(screen.getByTestId('wired-context-menu-button-id'), { target: { value: 'Open Door' } });
        fireEvent.change(screen.getByTestId('wired-context-menu-button-text'), { target: { value: 'Open' } });
        fireEvent.click(screen.getByText('Save box'));

        expect(saved().stringParam).toBe('open_door\tOpen');
    });

    it('refuses a button id without a text', () => {
        mocks.trigger = { intData: [], stringData: 'open\t' };
        render(<WiredExtraContextMenuItemView />);

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.validation).toBe('Enter a button text of 1 to 100 characters on one line.');
        expect(mocks.setIntParams).not.toHaveBeenCalled();
    });

    it('adds a condition in its frame: user variable of the clicked user, compared with a constant', () => {
        mocks.trigger = { intData: [], stringData: 'open\tOpen' };
        render(<WiredExtraContextMenuItemView />);

        fireEvent.click(screen.getByTestId('wired-context-menu-enabled-add'));
        expect(screen.getByTestId('wired-context-menu-predicate')).toBeInTheDocument();

        // A condition without a variable may not be saved.
        fireEvent.click(screen.getByText('Save box'));
        expect(mocks.validation).toBe('Select an available variable and a valid comparison. Value comparisons need variables with a numeric value.');

        // The pointer needs an execution context: not offered.
        expect(screen.queryByText('pick pointer')).toBeNull();
        fireEvent.click(screen.getByText('pick coins'));
        selectOption(screen.getByTestId('wired-context-menu-predicate-variable-source'), 'The clicked user');
        selectOption(screen.getByTestId('wired-context-menu-predicate-mode'), 'exists & value matches');
        selectOption(screen.getByTestId('wired-context-menu-predicate-comparator'), '>');
        fireEvent.change(screen.getByTestId('wired-context-menu-predicate-constant'), { target: { value: '3' } });
        fireEvent.click(screen.getByTestId('wired-context-menu-predicate-ok'));

        expect(screen.queryByTestId('wired-context-menu-predicate')).toBeNull();
        expect(screen.getByTestId('wired-context-menu-enabled-edit-0')).toHaveTextContent('coins > 3');

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.validation).toBe(true);
        expect(saved().intParams.slice(8, 15)).toEqual([1, 2, 1, 2, 0, 3, -10]);
        expect(saved().variableIds[2]).toBe('user:12');
        expect(saved().sources.users[2]).toBe(11);
    });

    it('refuses a value comparison on a variable without a value', () => {
        mocks.trigger = { intData: [], stringData: 'open\tOpen' };
        render(<WiredExtraContextMenuItemView />);

        fireEvent.click(screen.getByTestId('wired-context-menu-visibility-add'));
        fireEvent.click(screen.getByText('pick flag'));
        selectOption(screen.getByTestId('wired-context-menu-predicate-mode'), 'exists & value matches');
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.validation).toBe('Select an available variable and a valid comparison. Value comparisons need variables with a numeric value.');
    });

    it('stops at three conditions and removes one', () => {
        mocks.trigger = { intData: [], stringData: '' };
        render(<WiredExtraContextMenuItemView />);

        for (let index = 0; index < 3; index++) {
            fireEvent.click(screen.getByTestId('wired-context-menu-visibility-add'));
            fireEvent.click(screen.getByTestId('wired-context-menu-predicate-ok'));
        }

        expect(screen.queryByTestId('wired-context-menu-visibility-add')).toBeNull();
        expect(screen.getByTestId('wired-context-menu-visibility')).toHaveTextContent('3 / 3');

        fireEvent.click(screen.getByTestId('wired-context-menu-visibility-remove-1'));

        expect(screen.getByTestId('wired-context-menu-visibility')).toHaveTextContent('2 / 3');
        expect(screen.getByTestId('wired-context-menu-visibility-add')).toBeInTheDocument();
    });

    it('shows the furni restrictions for a furni menu and saves its type', () => {
        mocks.trigger = { intData: [], stringData: '' };
        render(<WiredExtraContextMenuItemView />);

        expect(screen.getByTestId('wired-context-menu-user-restrictions')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('wired-context-menu-type-0'));

        expect(screen.queryByTestId('wired-context-menu-user-restrictions')).toBeNull();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Wall furni' }));
        fireEvent.click(screen.getByText('Save box'));

        expect(saved().intParams[0]).toBe(0);
        expect(saved().intParams.slice(43, 45)).toEqual([1, 0]);
    });
});
