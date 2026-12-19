/* @vitest-environment jsdom */
import { AddLinkEventTracker, type ILinkEventTracker } from '@octane/renderer';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FurniItem } from '../../../hooks/furni-editor';

const editor = vi.hoisted(() => ({
    searchItems: vi.fn(),
    loadDetail: vi.fn(),
    clearError: vi.fn(),
    loadInteractions: vi.fn(),
    probeRelated: vi.fn()
}));

vi.mock('../../../hooks', async (orig) => ({ ...(await orig<Record<string, unknown>>()), useHasPermission: () => true }));
vi.mock('../../../hooks/furni-editor', () => ({
    useFurniEditor: () => ({
        items: [],
        total: 0,
        page: 1,
        loading: false,
        error: 'Request failed',
        clearError: editor.clearError,
        selectedItem: null,
        setSelectedItem: vi.fn(),
        catalogItems: [],
        furniDataEntry: null,
        furniDataDiagnostic: null,
        interactions: [],
        relatedItems: [],
        probeRelated: editor.probeRelated,
        searchItems: editor.searchItems,
        loadDetail: editor.loadDetail,
        loadBySpriteId: vi.fn(),
        updateItem: vi.fn(),
        deleteItem: vi.fn(),
        loadInteractions: editor.loadInteractions,
        updateFurnidata: vi.fn(),
        revertFurnidata: vi.fn(),
        updateFurnidataStructure: vi.fn(),
        syncPublicName: vi.fn(),
        importText: vi.fn(),
        importResult: null
    })
}));
vi.mock('./FurniEditorEditView', () => ({ FurniEditorEditView: () => <div data-testid="desktop-edit" /> }));

import { useHandheldStore } from '../../../state/handheldStore';
import { FurniEditorView } from '../FurniEditorView';
import { FurniEditorSearchView } from './FurniEditorSearchView';
import { HandheldFurniEditorSearchView } from './HandheldFurniEditorSearchView';
import { HandheldFurniEditorView } from './HandheldFurniEditorView';

const phone = (active: boolean) => act(() => useHandheldStore.setState({ layout: { active, orientation: 'portrait' } as never }));

const row = (id: number, itemName: string, interactionType = 'default'): FurniItem => ({
    id,
    spriteId: id + 100,
    itemName,
    publicName: `${itemName} public`,
    type: 's',
    width: 1,
    length: 1,
    stackHeight: 1,
    allowStack: true,
    allowWalk: false,
    allowSit: false,
    allowLay: false,
    interactionType,
    interactionModesCount: 1
});

beforeEach(() => {
    for (const fn of Object.values(editor)) fn.mockReset();
    if (!document.getElementById('draggable-windows-container')) {
        const container = document.createElement('div');

        container.id = 'draggable-windows-container';
        document.body.appendChild(container);
    }
    phone(true);
});

afterEach(() => {
    cleanup();
    phone(false);
});

const renderSearch = (overrides: Partial<ComponentProps<typeof HandheldFurniEditorSearchView>> = {}) => {
    const props: ComponentProps<typeof HandheldFurniEditorSearchView> = {
        query: 'thr',
        typeFilter: '',
        sortField: 'id',
        sortDir: 'asc',
        sortFields: [
            { field: 'id', label: 'ID' },
            { field: 'itemName', label: 'Name' }
        ],
        rows: [
            { item: row(1, 'throne'), note: null },
            { item: row(2, 'wf_trg_enter_room'), note: 'classname suggests "wf_trg_enter_room"' }
        ],
        itemCount: 2,
        flaggedCount: 1,
        onlyFlagged: false,
        total: 45,
        from: 21,
        to: 40,
        loading: false,
        page: 2,
        totalPages: 3,
        pageInput: '2',
        onQuery: vi.fn(),
        onType: vi.fn(),
        onSort: vi.fn(),
        onToggleFlagged: vi.fn(),
        onPageInput: vi.fn(),
        onGoTo: vi.fn(),
        onSelect: vi.fn(),
        ...overrides
    };

    render(<HandheldFurniEditorSearchView {...props} />);

    return props;
};

describe('HandheldFurniEditorSearchView', () => {
    it('lists the furni as cards that open the editor', () => {
        const props = renderSearch();
        const [throne, flagged] = screen.getAllByTestId('furni-row');

        expect(within(throne).getByText('throne public')).toBeInTheDocument();
        expect(within(flagged).getByRole('img', { name: 'classname suggests "wf_trg_enter_room"' })).toBeInTheDocument();
        fireEvent.click(flagged);
        expect(props.onSelect).toHaveBeenCalledWith(2);
        expect(screen.getByRole('status')).toHaveTextContent('Showing 21–40 of 45');
    });

    it('searches, filters, sorts and pages through the desktop handlers', () => {
        const props = renderSearch();

        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'lamp' } });
        expect(props.onQuery).toHaveBeenCalledWith('lamp');
        fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
        expect(props.onQuery).toHaveBeenCalledWith('');
        fireEvent.click(screen.getByTestId('furni-type-i'));
        expect(props.onType).toHaveBeenCalledWith('i');
        fireEvent.click(screen.getByTestId('furni-sort-itemName'));
        expect(props.onSort).toHaveBeenCalledWith('itemName');
        expect(screen.getByTestId('furni-sort-id')).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(screen.getByTestId('furni-only-flagged'));
        expect(props.onToggleFlagged).toHaveBeenCalledTimes(1);
        expect(screen.getByText(/Rows whose interaction type has no class/)).toBeTruthy();

        fireEvent.click(screen.getByTestId('furni-page-first'));
        fireEvent.click(screen.getByTestId('furni-page-previous'));
        fireEvent.click(screen.getByTestId('furni-page-next'));
        fireEvent.click(screen.getByTestId('furni-page-last'));
        expect(vi.mocked(props.onGoTo).mock.calls).toEqual([[1], [1], [3], [3]]);

        const pageInput = screen.getByRole('textbox', { name: 'Page' });
        fireEvent.change(pageInput, { target: { value: '3' } });
        expect(props.onPageInput).toHaveBeenCalledWith('3');
        fireEvent.keyDown(pageInput, { key: 'Enter' });
        expect(props.onGoTo).toHaveBeenLastCalledWith(2);
    });

    it('says when nothing was found', () => {
        renderSearch({ rows: [], itemCount: 0, total: 0, flaggedCount: 0 });

        expect(screen.getByText('No furni found')).toBeInTheDocument();
        expect(screen.queryByTestId('furni-only-flagged')).toBeNull();
    });
});

describe('HandheldFurniEditorView', () => {
    it('switches tabs, dismisses the error and closes', () => {
        const props: ComponentProps<typeof HandheldFurniEditorView> = {
            activeTab: 'edit',
            hasSelection: true,
            error: 'Save failed',
            searchView: <div data-testid="search" />,
            editView: <div data-testid="edit" />,
            onTab: vi.fn(),
            onDismissError: vi.fn(),
            onClose: vi.fn()
        };

        render(<HandheldFurniEditorView {...props} />);

        expect(screen.getByTestId('edit')).toBeInTheDocument();
        expect(screen.queryByTestId('search')).toBeNull();
        fireEvent.click(screen.getByRole('tab', { name: 'Search' }));
        expect(props.onTab).toHaveBeenCalledWith('search');
        expect(screen.getByRole('alert')).toHaveTextContent('Save failed');
        fireEvent.click(screen.getByRole('button', { name: 'dismiss error' }));
        expect(props.onDismissError).toHaveBeenCalledTimes(1);
        fireEvent.click(document.querySelector('.octane-handheld-sheet__caption-button.is-close') as HTMLButtonElement);
        expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    it('has no Edit tab while no furni is open', () => {
        render(
            <HandheldFurniEditorView
                activeTab="search"
                editView={null}
                error={null}
                hasSelection={false}
                searchView={<div data-testid="search" />}
                onClose={vi.fn()}
                onDismissError={vi.fn()}
                onTab={vi.fn()}
            />
        );

        expect(screen.queryByRole('tab', { name: 'Edit' })).toBeNull();
    });
});

describe('the furni editor on a phone', () => {
    it('takes the phone branch of the window and of its search', async () => {
        render(<FurniEditorView />);
        const tracker = vi
            .mocked(AddLinkEventTracker)
            .mock.calls.map(([value]) => value as ILinkEventTracker)
            .find((value) => value.eventUrlPrefix === 'furni-editor/');

        await act(async () => tracker?.linkReceived('furni-editor/show'));

        expect(document.querySelector('.octane-handheld-staff-furni')).not.toBeNull();
        expect(document.querySelector('.octane-handheld-staff-furni__search')).not.toBeNull();
        expect(editor.searchItems).toHaveBeenCalledWith('', '', 1, 'id', 'asc');
        fireEvent.click(screen.getByRole('button', { name: 'dismiss error' }));
        expect(editor.clearError).toHaveBeenCalledTimes(1);
    });

    it('keeps the desktop search off the phone layout', () => {
        phone(false);
        render(<FurniEditorSearchView interactions={[]} items={[row(1, 'throne')]} loading={false} page={1} total={1} onSearch={vi.fn()} onSelect={vi.fn()} />);

        expect(document.querySelector('.octane-handheld-staff-furni__search')).toBeNull();
        expect(screen.getAllByRole('row')).toHaveLength(2);
    });
});
