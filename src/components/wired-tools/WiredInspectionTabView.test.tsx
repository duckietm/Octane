import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ButtonHTMLAttributes, PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../api')>()),
    GetConfigurationValue: (_key: string, fallback: string) => fallback,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    LocalizeText: (key: string) => (key === 'wiredmenu.inspection.highlight_wireds' ? 'Highlight Wired boxes that have this furni in their furni picks' : key)
}));

vi.mock('../../common', () => ({
    Button: ({ children, ...props }: PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>>) => (
        <button type="button" {...props}>
            {children}
        </button>
    ),
    LayoutAvatarImageView: () => null,
    LayoutPetImageView: () => null,
    LayoutRoomObjectImageView: () => null,
    Text: ({ children }: PropsWithChildren) => <span>{children}</span>
}));

const uiState = {
    inspectionType: 'furni',
    setInspectionType: vi.fn()
};

vi.mock('./wiredCreatorToolsUiStore', () => ({
    useWiredCreatorToolsUiStore: (selector: (state: typeof uiState) => unknown) => selector(uiState)
}));

import type { WiredObjectVariableRow } from './WiredInspectionRows.helpers';
import { WiredInspectionTabView, type WiredInspectionTabViewProps } from './WiredInspectionTabView';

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

const HIGHLIGHT = 'Highlight Wired boxes that have this furni in their furni picks';

const props = (overrides: Partial<WiredInspectionTabViewProps> = {}): WiredInspectionTabViewProps => ({
    selectedFurni: null,
    selectedUser: null,
    roomId: 1,
    previewPlaceholder: 'Select a furni',
    keepSelected: false,
    onKeepSelectedChange: vi.fn(),
    isLoading: false,
    objectKey: 'furni:1',
    rows: [],
    selectedVariableId: '',
    onSelectVariable: vi.fn(),
    onChangeValue: vi.fn(),
    giveVariables: [],
    canGive: false,
    onGive: vi.fn(),
    canRemove: false,
    onRemove: vi.fn(),
    ...overrides
});
const renderTab = (overrides: Partial<WiredInspectionTabViewProps> = {}) => render(<WiredInspectionTabView {...props(overrides)} />);

describe('WiredInspectionTabView', () => {
    afterEach(() => {
        cleanup();
        uiState.inspectionType = 'furni';
    });

    it('shows the highlight button on the furni preview, disabled while no box picks the furni', () => {
        renderTab();

        expect(screen.getByRole('button', { name: HIGHLIGHT })).toBeDisabled();
    });

    it('toggles the highlight of the boxes that pick the furni', () => {
        const onToggleHighlightWireds = vi.fn();

        renderTab({ canHighlightWireds: true, isHighlightingWireds: true, onToggleHighlightWireds });

        const button = screen.getByRole('button', { name: HIGHLIGHT });

        expect(button).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(button);
        expect(onToggleHighlightWireds).toHaveBeenCalledTimes(1);
    });

    it('has no highlight button for a user or the room', () => {
        uiState.inspectionType = 'user';
        renderTab({ canHighlightWireds: true });

        expect(screen.queryByRole('button', { name: HIGHLIGHT })).toBeNull();
    });

    it('shows the text of a value and flashes it when it changes, not when another object is picked', () => {
        const hidden = row('1', 'big', 2147483647, { text: { kind: 'hidden', text: 'Hidden', tooltip: 'Too big' } });
        const view = renderTab({ rows: [hidden, row('2', 'small', 5)] });
        const flash = () => document.querySelector('.octane-wired-cell__flash');

        expect(screen.getByText('Hidden')).toBeInTheDocument();
        expect(flash()).toBeNull();

        view.rerender(<WiredInspectionTabView {...props({ objectKey: 'furni:2', rows: [row('2', 'small', 6)] })} />);
        expect(flash()).toBeNull();

        view.rerender(<WiredInspectionTabView {...props({ objectKey: 'furni:2', rows: [row('2', 'small', 7)] })} />);
        expect(flash()).not.toBeNull();
    });

    it('greys "Keep selected" out for the room', () => {
        uiState.inspectionType = 'global';
        renderTab();

        expect(screen.getByRole('checkbox', { name: 'Keep selected' })).toHaveAttribute('aria-disabled', 'true');
    });

    it('uses the official texts for its labels', () => {
        renderTab();

        expect(screen.getByText('Keep selected')).toBeInTheDocument();
        expect(screen.getByText('Element type:')).toBeInTheDocument();
        expect(screen.getByText('Nothing to display')).toBeInTheDocument();
    });
});
