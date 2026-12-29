import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type FC, useReducer } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { initialState, reducer } from '../state/reducer';
import { FloorplanWallHeightControl } from './FloorplanWallHeightControl';

const Editor: FC<{ wallHeight: number }> = ({ wallHeight }) => {
    const [state, dispatch] = useReducer(reducer, { ...initialState, wallHeight });

    return (
        <>
            <FloorplanWallHeightControl dispatch={dispatch} state={state} />
            <output data-testid="value">{state.wallHeight}</output>
        </>
    );
};

describe('FloorplanWallHeightControl', () => {
    afterEach(() => cleanup());

    it('is off while the walls follow the floor, and takes the number on show when ticked', () => {
        render(<Editor wallHeight={0} />);

        expect(screen.getByTestId('wall-height-fixed')).toHaveAttribute('aria-checked', 'false');
        expect(screen.getByTestId('wall-height')).toHaveAttribute('data-fixed', 'false');
        expect(screen.getByTestId('wall-height-badge')).toHaveTextContent('1');

        fireEvent.click(screen.getByTestId('wall-height-fixed'));
        expect(screen.getByTestId('value')).toHaveTextContent('1');
    });

    it('remembers the height when it is switched off and on again', () => {
        render(<Editor wallHeight={7} />);

        fireEvent.click(screen.getByTestId('wall-height-fixed'));
        expect(screen.getByTestId('value')).toHaveTextContent('0');
        expect(screen.getByTestId('wall-height-badge')).toHaveTextContent('7');

        fireEvent.click(screen.getByTestId('wall-height-fixed'));
        expect(screen.getByTestId('value')).toHaveTextContent('7');
    });
});
