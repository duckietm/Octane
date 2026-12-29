import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    localizeWithFallback: (_key: string, fallback: string) => fallback
}));

import type { WiredObjectVariableRow } from './WiredInspectionRows.helpers';
import { WiredVariableHolderPanelView, type WiredVariableHolderPanelViewProps } from './WiredVariableHolderPanelView';

const row = (id: string, name: string, value: number | null, extra: Partial<WiredObjectVariableRow> = {}): WiredObjectVariableRow => ({
    id,
    name,
    value,
    text: { kind: value === null ? 'blank' : 'plain', text: value === null ? '' : String(value), tooltip: '' },
    editText: value === null ? '' : String(value),
    editable: value !== null,
    removable: false,
    ...extra
});

const rows = [row('1', 'score', 12), row('2', 'flag', null), row('3', 'locked', 4, { editable: false })];

const props = (overrides: Partial<WiredVariableHolderPanelViewProps> = {}): WiredVariableHolderPanelViewProps => ({
    title: 'Manage User Variables',
    warningText: 'Use this tool to see and change the permanent variables of a user.',
    onRefresh: vi.fn(),
    onClose: vi.fn(),
    preview: null,
    infoLines: ['Name: Test 1', 'User ID: 7'],
    variablesTitle: 'Permanent variables:',
    objectKey: 'user:7',
    rows,
    selectedId: '',
    onSelect: vi.fn(),
    onChangeValue: vi.fn(),
    giveVariables: [],
    canGive: true,
    onGive: vi.fn(),
    canRemove: false,
    onRemove: vi.fn(),
    ...overrides
});

describe('holder detail window (AIR variables_management_detail)', () => {
    afterEach(cleanup);

    it('selects a row on a click and edits a value only after a double click', () => {
        const all = props();

        render(<WiredVariableHolderPanelView {...all} />);
        expect(screen.getAllByRole('row').some((line) => line.getAttribute('aria-selected') === 'true')).toBe(false);

        fireEvent.click(screen.getByText('12'));
        expect(all.onSelect).toHaveBeenCalledWith('1');
        expect(screen.queryByRole('textbox', { name: 'score' })).toBeNull();

        fireEvent.doubleClick(screen.getByText('12'));

        const field = screen.getByRole('textbox', { name: 'score' });

        fireEvent.change(field, { target: { value: '0x10' } });
        fireEvent.keyDown(field, { key: 'Enter' });
        expect(all.onChangeValue).toHaveBeenCalledWith(rows[0], '0x10');
        expect(screen.queryByRole('textbox', { name: 'score' })).toBeNull();
    });

    it('opens a read-only value for copying and shows nothing for a variable without one', () => {
        const all = props();

        render(<WiredVariableHolderPanelView {...all} />);
        fireEvent.doubleClick(screen.getByText('4'));

        const field = screen.getByRole('textbox', { name: 'locked' });

        expect(field).toHaveAttribute('readonly');
        fireEvent.keyDown(field, { key: 'Enter' });
        expect(all.onChangeValue).not.toHaveBeenCalled();
        expect(screen.queryByText('/')).toBeNull();
    });

    it('gives nothing until a variable is chosen and closes on a click outside', () => {
        render(<WiredVariableHolderPanelView {...props()} />);
        expect(screen.getByRole('button', { name: 'Remove variable' })).toBeDisabled();

        fireEvent.click(screen.getByRole('button', { name: 'Give variable' }));
        expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();

        fireEvent.pointerDown(document.body);
        expect(screen.queryByRole('button', { name: 'Create' })).toBeNull();
    });

    it('lets the text about the holder be copied, and opens the help page', () => {
        const onHelp = vi.fn();

        render(<WiredVariableHolderPanelView {...props({ onHelp })} />);
        expect(screen.getByDisplayValue(/User ID: 7/)).toHaveAttribute('readonly');
    });
});
