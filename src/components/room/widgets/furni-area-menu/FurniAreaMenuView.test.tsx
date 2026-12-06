/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFurniAreaMenuStore } from '../../../../hooks/rooms/widgets/furniAreaMenuStore';
import { FurniAreaMenuView } from './FurniAreaMenuView';

const selectItem = vi.fn();

vi.mock('../../../../hooks', () => ({
    useFurniChooserActions: () => ({ selectItem }),
    useRoom: () => ({ roomSession: null })
}));

vi.mock('../choosers/ChooserWidgetView', () => ({
    userTypeLabel: (type: string) => (type === '2' ? 'Pet' : `type ${type}`)
}));

afterEach(() => {
    cleanup();
    selectItem.mockReset();
    act(() => useFurniAreaMenuStore.getState().close());
});

const items = [
    { id: 4, category: 30, name: 'Chair' },
    { id: 2, category: 40, name: 'Poster' }
];

describe('FurniAreaMenuView', () => {
    it('names the kind of a player, pet or bot row', () => {
        render(<FurniAreaMenuView />);
        act(() =>
            useFurniAreaMenuStore.getState().open({ x: 30, y: 40, items: [{ id: 9, category: 20, name: 'Rex', type: '2' }, ...items] as never })
        );

        expect(screen.getAllByRole('menuitem').map((row) => row.textContent)).toEqual(['Rex (Pet)', 'Chair', 'Poster']);
    });

    it('shows nothing while no menu is open', () => {
        render(<FurniAreaMenuView />);

        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('lists the furni and selects the one picked, then closes', () => {
        render(<FurniAreaMenuView />);
        act(() => useFurniAreaMenuStore.getState().open({ x: 30, y: 40, items: items as never }));

        const rows = screen.getAllByRole('menuitem');

        expect(rows.map((row) => row.textContent)).toEqual(['Chair', 'Poster']);

        fireEvent.click(rows[1]);

        expect(selectItem).toHaveBeenCalledWith(items[1]);
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('closes on Escape and on a press outside it', () => {
        render(<FurniAreaMenuView />);
        act(() => useFurniAreaMenuStore.getState().open({ x: 30, y: 40, items: items as never }));

        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByRole('menu')).toBeNull();

        act(() => useFurniAreaMenuStore.getState().open({ x: 30, y: 40, items: items as never }));
        fireEvent.pointerDown(document.body);
        expect(screen.queryByRole('menu')).toBeNull();
        expect(selectItem).not.toHaveBeenCalled();
    });
});
