import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../common', () => ({
    LayoutAvatarImageView: () => <div />,
    LayoutFurniImageView: () => <div data-testid="furni-image" />
}));

const { SnowWarArenaEditorPanel, SnowWarEditorHud } = await import('./SnowWarArenaPanels');

afterEach(() => cleanup());

const panel = (overrides = {}) => {
    const props = {
        paletteSel: null,
        walkableTileCount: 42,
        furniSearch: '',
        furniMatches: [],
        placingFurni: null,
        selectedItem: null,
        selectedFurni: null,
        selectedStateCount: undefined,
        selectedStateMax: 0,
        backdropItem: null,
        onPaletteSelect: vi.fn(),
        onSelectIndex: vi.fn(),
        onResetHover: vi.fn(),
        onClearAll: vi.fn(),
        onOpenFloorplan: vi.fn(),
        onFurniSearch: vi.fn(),
        onRotate: vi.fn(),
        onDelete: vi.fn(),
        onCycleState: vi.fn(),
        onBackdropUrl: vi.fn(),
        onBackdropOffsetZ: vi.fn(),
        ...overrides
    };

    render(<SnowWarArenaEditorPanel {...props} />);

    return props;
};

describe('the arena workshop panel', () => {
    it('picks a prop from the palette (again to put it down) and leaves the selection', () => {
        const props = panel();

        fireEvent.click(screen.getByText('tree1'));

        const toggle = props.onPaletteSelect.mock.calls[0][0] as (previous: string | null) => string | null;
        expect(toggle(null)).toBe('sw_tree1');
        expect(toggle('sw_tree1')).toBeNull();
        expect(props.onSelectIndex).toHaveBeenCalledWith(-1);
        expect(props.onResetHover).toHaveBeenCalled();
        expect(screen.getByText(/42/)).toBeTruthy();
    });

    it('steps the state of the selected furni within its range', () => {
        const props = panel({
            selectedItem: { name: 'lamp', x: 0, y: 0, rotation: 2, imageUrl: '', offsetZ: 0, state: 2 },
            selectedStateCount: 3,
            selectedStateMax: 2
        });

        expect(screen.getByText('2 / 2')).toBeTruthy();
        expect((screen.getByText('+') as HTMLButtonElement).disabled).toBe(true);

        fireEvent.click(screen.getByText('−'));
        expect(props.onCycleState).toHaveBeenCalledWith(-1);

        fireEvent.click(screen.getByText('Rotate'));
        fireEvent.click(screen.getByText('Delete'));
        expect(props.onRotate).toHaveBeenCalledOnce();
        expect(props.onDelete).toHaveBeenCalledOnce();
    });

    it('hands the arena name, publish and exit to the editor bar', () => {
        const onArenaNameChange = vi.fn();
        const onPublish = vi.fn();

        render(<SnowWarEditorHud arenaName="Ice" clock="1:05" onArenaNameChange={onArenaNameChange} onExit={vi.fn()} onPublish={onPublish} />);

        expect(screen.getByText('1:05')).toBeTruthy();
        fireEvent.change(screen.getByDisplayValue('Ice'), { target: { value: 'Fire' } });
        fireEvent.click(screen.getByText('Publish arena'));
        expect(onArenaNameChange).toHaveBeenCalledWith('Fire');
        expect(onPublish).toHaveBeenCalledOnce();
    });
});
