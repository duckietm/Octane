import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { selectOption } from '../../../test-utils/selectOption';

vi.mock('../../../api', async (importOriginal) => ({ ...(await importOriginal<typeof import('../../../api')>()), LocalizeText: (key: string) => key }));

import { initialState } from '../state/reducer';
import { FloorplanOptionsPanel } from './FloorplanOptionsPanel';

describe('FloorplanOptionsPanel', () => {
    afterEach(() => cleanup());
    it('clicking entry direction cycles 0..7', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, door: { x: 0, y: 0, dir: 2 as const } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);
        fireEvent.click(getByTestId('entry-dir'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_DOOR_DIR', dir: 3, source: 'local' });
    });

    it('turns like AIR: left steps the direction up, right steps it down, wrapping at 0 and 7', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, door: { x: 0, y: 0, dir: 0 as const } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);

        fireEvent.click(getByTestId('entry-dir-prev'));
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_DOOR_DIR', dir: 1, source: 'local' });
        fireEvent.click(getByTestId('entry-dir-next'));
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_DOOR_DIR', dir: 7, source: 'local' });
        expect(getByTestId('entry-dir').getAttribute('data-dir')).toBe('0');
    });

    it('wraps from 7 back to 0', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, door: { x: 0, y: 0, dir: 7 as const } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);
        fireEvent.click(getByTestId('entry-dir'));
        expect(dispatch).toHaveBeenCalledWith({ type: 'SET_DOOR_DIR', dir: 0, source: 'local' });
    });

    it('picks the thickness of the walls and the floor from drop-down menus', () => {
        const dispatch = vi.fn();
        const state = { ...initialState, thickness: { wall: 2 as const, floor: 1 as const } };
        const { getByTestId } = render(<FloorplanOptionsPanel state={state} dispatch={dispatch} />);

        expect(getByTestId('wall-thickness')).toHaveTextContent('navigator.roomsettings.wall_thickness.normal');
        expect(getByTestId('floor-thickness')).toHaveTextContent('navigator.roomsettings.floor_thickness.thin');

        selectOption(getByTestId('wall-thickness'), 'navigator.roomsettings.wall_thickness.thick');
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_THICKNESS', wall: 3, source: 'local' });

        selectOption(getByTestId('floor-thickness'), 'navigator.roomsettings.floor_thickness.thinnest');
        expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_THICKNESS', floor: 0, source: 'local' });
    });
});
