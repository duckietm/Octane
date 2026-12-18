/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectOption } from '../../../../test-utils/selectOption';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    setSourceTypes: vi.fn(),
    trigger: null as Record<string, unknown> | null
}));

vi.mock('../../../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    LocalizeText: (key: string) => key,
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0 }
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger: mocks.trigger, setIntParams: mocks.setIntParams, setStringParam: mocks.setStringParam, setSourceTypes: mocks.setSourceTypes })
}));

vi.mock('../WiredSourcesSelector', () => ({ WiredSourcesSelector: () => <div>sources</div> }));

vi.mock('./WiredActionBaseView', () => ({
    WiredActionBaseView: ({ children, save }: PropsWithChildren<{ save: () => void }>) => (
        <div>
            {children}
            <button type="button" onClick={save}>
                Save box
            </button>
        </div>
    )
}));

import { WiredActionGroupMembershipView } from './WiredActionGroupMembershipView';

const OWNED = [
    { groupId: 7, name: 'Builders' },
    { groupId: 9, name: 'Racers' }
];

describe('WiredActionGroupMembershipView (65 / 66)', () => {
    beforeEach(() => {
        mocks.setIntParams.mockClear();
        mocks.setSourceTypes.mockClear();
    });

    afterEach(cleanup);

    it('invite: puts "Select a group" first for a group not owned and saves [groupId]', () => {
        mocks.trigger = { code: 65, intData: [3], stringData: '', ownedGroups: OWNED, userSourceTypes: [0] };
        render(<WiredActionGroupMembershipView />);

        const dropdown = screen.getByRole('combobox', { name: 'Groups you own' });

        expect(dropdown.textContent).toContain('Select a group');
        expect(screen.queryByRole('checkbox')).toBeNull();

        selectOption(dropdown, 'Racers');
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([9]);
        expect(mocks.setSourceTypes).toHaveBeenCalledWith({ furni: [], users: [0] });
    });

    it('remove: reads the group and the cancel invitation option, saves [groupId, cancel]', () => {
        mocks.trigger = { code: 66, intData: [7, 1], stringData: '', ownedGroups: OWNED };
        render(<WiredActionGroupMembershipView />);

        const box = screen.getByRole('checkbox', { name: 'Cancel the group invitation if there is one' });

        expect(box.getAttribute('aria-checked')).toBe('true');
        expect(screen.getByRole('combobox', { name: 'Groups you own' }).textContent).toContain('Builders');

        fireEvent.click(box);
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([7, 0]);
    });

    it('shows "you own no group" as the only row when there is none', () => {
        mocks.trigger = { code: 65, intData: [], stringData: '', ownedGroups: [] };
        render(<WiredActionGroupMembershipView />);

        expect(screen.getByRole('combobox', { name: 'Groups you own' }).textContent).toContain('You do not own any groups');

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([0]);
    });
});
