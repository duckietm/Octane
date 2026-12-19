/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    setSourceTypes: vi.fn(),
    trigger: null as Record<string, unknown> | null
}));

vi.mock('../../../../api', () => ({ WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0, STUFF_SELECTION_OPTION_BY_ID: 1 } }));
vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger: mocks.trigger, setIntParams: mocks.setIntParams, setStringParam: mocks.setStringParam, setSourceTypes: mocks.setSourceTypes })
}));
vi.mock('../WiredSourcesSelector', () => ({
    WiredSourcesSelector: ({ usersTitle, userSource }: { usersTitle?: string; userSource: number }) => (
        <div data-testid="users-row" data-value={userSource}>
            {usersTitle ?? 'users-default'}
        </div>
    )
}));
vi.mock('./WiredConditionBaseView', () => ({
    WiredConditionBaseView: (props: PropsWithChildren<{ footer?: ReactNode; save: () => void }>) => (
        <div>
            {props.footer}
            <button type="button" onClick={props.save}>
                Save box
            </button>
        </div>
    )
}));

import { WiredConditionCinematicCameraControlledView } from './WiredConditionCinematicCameraControlledView';

afterEach(cleanup);

describe('WiredConditionCinematicCameraControlledView (48 / 51)', () => {
    it('has no params and the default user selection', () => {
        mocks.trigger = { intData: [], stringData: '', userSourceTypes: [200] };
        render(<WiredConditionCinematicCameraControlledView />);

        expect(screen.getByTestId('users-row')).toHaveTextContent('users-default');
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([]);
        expect(mocks.setStringParam).toHaveBeenCalledWith('');
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [200] });
    });
});
