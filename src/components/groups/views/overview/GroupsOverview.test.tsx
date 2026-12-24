import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useGroupInvitationsStore } from '../../../../state/groupInvitationsStore';
import { useGroupsOverviewStore } from '../../../../state/groupsOverviewStore';
import { useHandheldStore } from '../../../../state/handheldStore';

const h = vi.hoisted(() => ({
    handlers: new Map<string, (event: unknown) => void>(),
    sent: [] as { constructor: { name: string }; args: unknown[] }[],
    bubbles: [] as unknown[][],
    confirms: [] as unknown[][],
    groups: [] as number[],
    rooms: [] as number[],
    notificationActions: () => ({
        showSingleBubble: (...args: unknown[]) => h.bubbles.push(args),
        showConfirm: (...args: unknown[]) => h.confirms.push(args)
    })
}));

vi.mock('../../../../api', async () => {
    const actual = await vi.importActual<typeof import('../../../../api')>('../../../../api');

    return {
        ...actual,
        SendMessageComposer: (composer: { constructor: { name: string }; args: unknown[] }) => h.sent.push(composer),
        GetGroupInformation: (id: number) => h.groups.push(id),
        TryVisitRoom: (id: number) => h.rooms.push(id)
    };
});
vi.mock('../../../../api/utils/LocalizeText', () => ({ LocalizeText: (key: string) => key }));
vi.mock('../../../../api/utils/localizeWithFallback', () => ({
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    resolveLocalized: (_text: string, _key: string, fallback: string) => fallback,
    fillPlaceholders: (text: string) => text
}));

vi.mock('../../../../common', async () => {
    const actual = await vi.importActual<typeof import('../../../../common')>('../../../../common');

    return {
        ...actual,
        LayoutBadgeImageView: ({ badgeCode }: { badgeCode: string }) => <i className="badge-image" data-code={badgeCode} />
    };
});

vi.mock('../../../../hooks/events', async () => {
    const actual = await vi.importActual<typeof import('../../../../hooks/events')>('../../../../hooks/events');

    return {
        ...actual,
        useMessageEvent: (type: { name: string }, handler: (event: unknown) => void) => {
            h.handlers.set(type.name, handler);
        }
    };
});

vi.mock('../../../../hooks/notification', async () => {
    const actual = await vi.importActual<typeof import('../../../../hooks/notification')>('../../../../hooks/notification');

    return { ...actual, useNotificationActions: h.notificationActions };
});

vi.mock('../../../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../../../hooks')>('../../../../hooks');

    return { ...actual, useNotificationActions: h.notificationActions, useFriends: () => ({ friends: [] }) };
});

import { openGroupsOverview } from '../../../../hooks/groups/useGroupsOverviewActions';
import { GroupInvitationsView } from '../invitations/GroupInvitationsView';
import { GroupsOverviewView } from './GroupsOverviewView';

const Harness = () => (
    <>
        <GroupsOverviewView />
        <GroupInvitationsView />
    </>
);

const fire = (name: string, parser: unknown) => act(() => h.handlers.get(name)?.({ getParser: () => parser }));
const sent = (name: string) => h.sent.filter((composer) => composer.constructor.name === name).map((composer) => composer.args);
const listRequests = () => sent('GetGroupListComposer') as [number, number, number, string, number][];

interface Row {
    groupId: number;
    role?: number;
    homeRoomId?: number;
    invitationId?: number;
    inviterId?: number;
    inviterName?: string;
    creationDate?: string;
}

const entry = (row: Row) => ({
    name: `Group ${row.groupId}`,
    description: `About ${row.groupId}`,
    badgeCode: 'b05',
    memberCount: row.groupId * 2,
    role: 0,
    homeRoomId: 0,
    invitationId: 0,
    inviterId: 0,
    inviterName: '',
    trendingScore: 0,
    creationDate: '',
    ...row
});

/** Answers the last GetGroupList with these rows. */
const answer = (rows: Row[], totalResults = rows.length) => {
    const [requestId, listType, chunkIndex, query] = listRequests().at(-1) ?? [0, 0, 0, '', 0];

    fire('GroupListResultEvent', { requestId, resultCode: 0, listType, chunkIndex, chunkSize: 100, query, totalResults, entries: rows.map(entry) });
};

const list = () => screen.getByTestId('groups-overview-list');
const row = (groupId: number) => screen.getByTestId(`groups-overview-row-${groupId}`);

describe('groups overview window', () => {
    beforeEach(() => {
        h.handlers.clear();
        h.sent.length = 0;
        h.bubbles.length = 0;
        h.confirms.length = 0;
        h.groups.length = 0;
        h.rooms.length = 0;
        useGroupInvitationsStore.getState().reset();
        useGroupsOverviewStore.getState().reset();
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    afterEach(() => {
        vi.useRealTimers();
        cleanup();
    });

    it('opens on trending and asks list 0..5 by the navigation', () => {
        render(<Harness />);
        act(() => openGroupsOverview());

        expect(listRequests()).toEqual([[1, 4, 0, '', 0]]);
        expect(screen.getByRole('status')).toHaveTextContent('Loading groups...');

        fireEvent.click(screen.getByTestId('groups-overview-list-1'));
        fireEvent.click(screen.getByTestId('groups-overview-list-2'));
        fireEvent.click(screen.getByTestId('groups-overview-list-5'));

        expect(listRequests().map(([, listType]) => listType)).toEqual([4, 1, 2, 5]);
        expect(screen.getAllByText('New groups').length).toBeGreaterThan(0);
    });

    it('orders the own lists, newest first, and has no order menu on the others', () => {
        render(<Harness />);
        act(() => openGroupsOverview());
        expect(screen.queryByTestId('groups-overview-sort')).toBeNull();

        fireEvent.click(screen.getByTestId('groups-overview-list-0'));
        expect(listRequests().at(-1)).toEqual([2, 0, 0, '', 3]);
        answer([{ groupId: 1 }]);

        fireEvent.click(screen.getByRole('combobox', { name: 'Sort by' }));
        const option = screen.getByRole('option', { name: 'Alphabetical [A-Z]' });
        fireEvent.pointerDown(option);
        fireEvent.click(option);
        expect(listRequests().at(-1)).toEqual([3, 0, 0, '', 0]);

        fireEvent.click(screen.getByTestId('groups-overview-list-5'));
        expect(screen.queryByTestId('groups-overview-sort')).toBeNull();
    });

    it('draws each list type its own way: role and home room, creation date, inviter and answers', () => {
        render(<Harness />);
        act(() => openGroupsOverview());
        answer([{ groupId: 1, role: 3, homeRoomId: 40 }, { groupId: 2 }]);

        expect(within(row(1)).getByText('Owner')).toBeInTheDocument();
        expect(within(row(1)).getByText('2 members')).toBeInTheDocument();
        expect(within(row(2)).queryByText('Go to home room')).toBeNull();

        fireEvent.click(within(row(1)).getByRole('button', { name: 'Go to home room' }));
        fireEvent.click(within(row(1)).getByRole('button', { name: 'View group' }));

        expect(h.rooms).toEqual([40]);
        expect(h.groups).toEqual([1]);
        expect(screen.getByText('2 groups · Page 1 of 1')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('groups-overview-list-5'));
        answer([{ groupId: 3, creationDate: '18-12-2026', homeRoomId: 9 }]);

        expect(within(row(3)).getByText('Created on 18-12-2026')).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('groups-overview-list-3'));
        answer([
            { groupId: 4, invitationId: 41, inviterId: 0 },
            { groupId: 5, invitationId: 51, inviterId: 9, inviterName: 'Ann', homeRoomId: 9 },
            { groupId: 6, invitationId: 61, inviterId: 9 }
        ]);

        expect(within(row(4)).getByText('Invited by WIRED')).toBeInTheDocument();
        expect(within(row(5)).getByText('From Ann')).toBeInTheDocument();
        expect(within(row(6)).getByText('Invited by a Habbo')).toBeInTheDocument();
        expect(within(row(5)).getByText('Invited')).toBeInTheDocument();
        // No home room link on an invitation.
        expect(within(row(5)).queryByText('Go to home room')).toBeNull();
        expect(within(row(5)).getByRole('button', { name: 'Accept' })).toBeInTheDocument();
    });

    it('asks a search 300 ms after the last key, trimmed, from the first page', () => {
        vi.useFakeTimers();
        render(<Harness />);
        act(() => openGroupsOverview());
        answer([{ groupId: 1 }]);

        const input = screen.getByRole('textbox', { name: 'Search by group name...' });

        fireEvent.change(input, { target: { value: ' Bu' } });
        act(() => vi.advanceTimersByTime(200));
        fireEvent.change(input, { target: { value: ' Builders ' } });
        act(() => vi.advanceTimersByTime(299));

        expect(listRequests()).toHaveLength(1);
        expect(screen.getByRole('status')).toHaveTextContent('Loading groups...');

        act(() => vi.advanceTimersByTime(1));

        expect(listRequests()).toEqual([
            [1, 4, 0, '', 0],
            [2, 4, 0, 'Builders', 0]
        ]);

        answer([]);

        expect(screen.getByRole('status')).toHaveTextContent('No trending groups match your search');
        expect(input).toHaveValue(' Builders ');
    });

    it('asks a search at once on Enter', () => {
        vi.useFakeTimers();
        render(<Harness />);
        act(() => openGroupsOverview());

        const input = screen.getByRole('textbox', { name: 'Search by group name...' });

        fireEvent.change(input, { target: { value: 'Pixel' } });
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(listRequests().at(-1)).toEqual([2, 4, 0, 'Pixel', 0]);

        act(() => vi.advanceTimersByTime(1000));

        expect(listRequests()).toHaveLength(2);
    });

    it('pages from the cached chunk', () => {
        render(<Harness />);
        act(() => openGroupsOverview());
        answer(
            Array.from({ length: 45 }, (_, index) => ({ groupId: index + 1 })),
            45
        );

        expect(screen.getByText('45 groups · Page 1 of 3')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));

        expect(screen.getByText('45 groups · Page 2 of 3')).toBeInTheDocument();
        expect(row(21)).toBeInTheDocument();
        expect(listRequests()).toHaveLength(1);
    });

    it('opens on the invitations while any are pending, accepts one there and takes it off the list', () => {
        render(<Harness />);
        fire('GroupInvitationCountEvent', { pendingCount: 2 });
        act(() => openGroupsOverview());

        expect(listRequests()).toEqual([[1, 3, 0, '', 0]]);
        expect(screen.getByTestId('groups-overview-invitation-count')).toHaveTextContent('2');

        answer([
            { groupId: 8, invitationId: 81 },
            { groupId: 9, invitationId: 91 }
        ]);
        fireEvent.click(within(row(8)).getByRole('button', { name: 'Accept' }));

        expect(sent('RespondGroupInvitationComposer')).toEqual([[81, 0]]);
        expect(within(row(8)).getByRole('button', { name: 'Accept' })).toBeDisabled();

        fire('GroupInvitationActionResultEvent', {
            invitationId: 81,
            groupId: 8,
            action: 0,
            resultCode: 0,
            invitationStillExists: false,
            pendingCount: 1,
            group: { groupId: 8, name: 'Group 8', description: '', badgeCode: 'b05', memberCount: 17, role: 1, homeRoomId: 0 }
        });

        expect(within(list()).queryByText('Group 8')).toBeNull();
        expect(screen.getByText('1 groups · Page 1 of 1')).toBeInTheDocument();
        expect(screen.getByTestId('groups-overview-invitation-count')).toHaveTextContent('1');
        expect(listRequests()).toHaveLength(1);
    });

    it('puts a pushed invitation on top of the invitations list and rejects all behind a confirm', () => {
        render(<Harness />);
        act(() => openGroupsOverview(true));
        answer([{ groupId: 9, invitationId: 91 }]);

        fire('GroupInvitationChangedEvent', {
            added: true,
            changeType: 0,
            invitationId: 71,
            groupId: 7,
            pendingCount: 2,
            roomId: 0,
            group: { groupId: 7, name: 'Group 7', description: '', badgeCode: 'b05', memberCount: 3, role: 0, homeRoomId: 0 },
            inviterId: 4,
            inviterName: 'Bob'
        });

        const rows = within(list()).getAllByRole('listitem');

        expect(rows[0]).toHaveTextContent('Group 7');
        expect(within(rows[0]).getByText('From Bob')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Reject all' }));
        act(() => (h.confirms[0][1] as () => void)());

        expect(sent('RejectAllGroupInvitationsComposer')).toEqual([[]]);

        fire('GroupInvitationActionResultEvent', {
            invitationId: 0,
            groupId: 0,
            action: 3,
            resultCode: 0,
            invitationStillExists: false,
            pendingCount: 0,
            group: null
        });

        // The invitations list is asked again from its first page.
        expect(listRequests().at(-1)).toEqual([2, 3, 0, '', 0]);
        expect(screen.getByRole('button', { name: 'Reject all' })).toBeDisabled();
    });

    it('opens the invitation settings from the header', () => {
        render(<Harness />);
        act(() => openGroupsOverview());
        fireEvent.click(screen.getByRole('button', { name: 'Settings' }));

        expect(sent('GetGroupInvitationSettingsComposer')).toHaveLength(1);
        expect(screen.getByRole('combobox', { name: 'Allow group invitations from:' })).toBeInTheDocument();
    });

    it('asks the page again when the player joins or leaves a group on one of their lists', () => {
        render(<Harness />);
        act(() => openGroupsOverview());
        answer([{ groupId: 1 }]);
        fire('GuildMembershipsMessageEvent', {});

        expect(listRequests()).toHaveLength(1);

        fireEvent.click(screen.getByTestId('groups-overview-list-0'));
        answer([{ groupId: 1, role: 1 }]);
        fire('GuildMembershipsMessageEvent', {});

        expect(listRequests().at(-1)).toEqual([3, 0, 0, '', 3]);
    });

    it('opens the overview from the popup and answers on a phone card', () => {
        act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } }));
        render(<Harness />);

        fire('GroupInvitationChangedEvent', {
            added: true,
            changeType: 0,
            invitationId: 81,
            groupId: 810,
            pendingCount: 1,
            roomId: 55,
            group: { groupId: 810, name: 'Group 81', description: '', badgeCode: 'b05', memberCount: 3, role: 0, homeRoomId: 0 },
            inviterId: 0,
            inviterName: ''
        });

        fireEvent.click(within(screen.getByTestId('group-invitation-popup')).getByRole('button', { name: 'Group invitations' }));

        expect(screen.queryByTestId('group-invitation-popup')).toBeNull();
        expect(listRequests()).toEqual([[1, 3, 0, '', 0]]);
        expect(screen.getByRole('tab', { name: /Group invitations/ })).toHaveAttribute('aria-selected', 'true');

        answer([{ groupId: 810, invitationId: 81 }]);

        expect(within(list()).getByText('Invited by WIRED')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Accept: Group 810' }));

        expect(sent('RespondGroupInvitationComposer')).toEqual([[81, 0]]);

        fireEvent.click(screen.getByRole('tab', { name: 'Trending groups' }));

        expect(listRequests().at(-1)).toEqual([2, 4, 0, '', 0]);
    });
});
