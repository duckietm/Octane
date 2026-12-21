/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { selectOption } from '../../../../test-utils/selectOption';

const mocks = vi.hoisted(() => ({
    setIntParams: vi.fn(),
    setStringParam: vi.fn(),
    send: vi.fn(),
    handlers: new Map<unknown, (event: unknown) => void>(),
    trigger: null as Record<string, unknown> | null,
    knownGroups: [] as { groupId: number; groupName: string }[]
}));

vi.mock('../../../../api', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.send,
    WiredFurniType: { STUFF_SELECTION_OPTION_NONE: 0 }
}));

vi.mock('../../../../hooks', () => ({
    useWired: () => ({ trigger: mocks.trigger, setIntParams: mocks.setIntParams, setStringParam: mocks.setStringParam }),
    useUserGroups: () => ({ data: mocks.knownGroups }),
    useMessageEvent: (type: unknown, handler: (event: unknown) => void) => mocks.handlers.set(type, handler)
}));

vi.mock('./WiredTriggerBaseView', () => ({
    WiredTriggerBaseView: ({ children, save }: PropsWithChildren<{ save: () => void }>) => (
        <div>
            {children}
            <button type="button" onClick={save}>
                Save box
            </button>
        </div>
    )
}));

import { GetWiredGroupsComposer, WiredGroupsEvent } from '@octane/renderer';
import { WiredTriggerGroupMembershipView } from './WiredTriggerGroupMembershipView';

describe('WiredTriggerGroupMembershipView (31)', () => {
    beforeEach(() => {
        mocks.setIntParams.mockClear();
        mocks.setStringParam.mockClear();
        mocks.send.mockClear();
        mocks.handlers.clear();
        mocks.knownGroups = [];
    });

    afterEach(cleanup);

    it('defaults to the room group and joining: [0] and ""', () => {
        mocks.trigger = { intData: [], stringData: '' };
        render(<WiredTriggerGroupMembershipView />);

        expect(mocks.send.mock.calls[0][0]).toBeInstanceOf(GetWiredGroupsComposer);
        expect(screen.getByRole('radio', { name: 'Current group' }).getAttribute('aria-checked')).toBe('true');
        expect(screen.queryByRole('combobox')).toBeNull();

        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([0]);
        expect(mocks.setStringParam).toHaveBeenCalledWith('');
    });

    it('picks a group from the wired groups answer and the leave change', () => {
        mocks.trigger = { intData: [0], stringData: '' };
        mocks.knownGroups = [{ groupId: 1, groupName: 'Known only' }];
        render(<WiredTriggerGroupMembershipView />);

        act(() => mocks.handlers.get(WiredGroupsEvent)?.({ getParser: () => ({ groups: [{ groupId: 12, name: 'Sailors' }] }) }));

        fireEvent.click(screen.getByRole('radio', { name: 'Select from list' }));
        selectOption(screen.getByRole('combobox', { name: 'Choose a group' }), 'Sailors');
        fireEvent.click(screen.getByRole('radio', { name: 'Leaves the group' }));
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setIntParams).toHaveBeenCalledWith([1]);
        expect(mocks.setStringParam).toHaveBeenCalledWith('12');
    });

    it('reads a picked group, lists the groups the client knows until the answer arrives, and saves "" without a pick', () => {
        mocks.trigger = { intData: [1], stringData: '5' };
        mocks.knownGroups = [{ groupId: 5, groupName: 'Painters' }];
        render(<WiredTriggerGroupMembershipView />);

        expect(screen.getByRole('radio', { name: 'Select from list' }).getAttribute('aria-checked')).toBe('true');
        expect(screen.getByRole('combobox', { name: 'Choose a group' }).textContent).toContain('Painters');
        expect(screen.getByRole('radio', { name: 'Leaves the group' }).getAttribute('aria-checked')).toBe('true');

        fireEvent.click(screen.getByRole('radio', { name: 'Current group' }));
        fireEvent.click(screen.getByText('Save box'));

        expect(mocks.setStringParam).toHaveBeenCalledWith('');
    });
});
