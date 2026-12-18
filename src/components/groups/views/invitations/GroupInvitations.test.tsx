import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useGroupInvitationsStore } from '../../../../state/groupInvitationsStore';
import { useHandheldStore } from '../../../../state/handheldStore';
import { selectOption } from '../../../../test-utils/selectOption';

const h = vi.hoisted(() => ({
    handlers: new Map<string, (event: unknown) => void>(),
    sent: [] as { constructor: { name: string }; args: unknown[] }[],
    bubbles: [] as unknown[][],
    confirms: [] as unknown[][],
    profiles: [] as number[],
    friends: [] as { id: number; name: string; figure: string }[]
}));

vi.mock('../../../../api', async () => {
    const actual = await vi.importActual<typeof import('../../../../api')>('../../../../api');

    return {
        ...actual,
        SendMessageComposer: (composer: { constructor: { name: string }; args: unknown[] }) => h.sent.push(composer),
        GetUserProfile: (id: number) => h.profiles.push(id),
        GetGroupInformation: vi.fn()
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
        LayoutBadgeImageView: ({ badgeCode }: { badgeCode: string }) => <i className="badge-image" data-code={badgeCode} />,
        LayoutAvatarImageView: () => <i className="avatar-image" />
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

    return {
        ...actual,
        useNotificationActions: () => ({
            showSingleBubble: (...args: unknown[]) => h.bubbles.push(args),
            showConfirm: (...args: unknown[]) => h.confirms.push(args)
        })
    };
});

vi.mock('../../../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../../../hooks')>('../../../../hooks');

    return {
        ...actual,
        useNotificationActions: () => ({
            showSingleBubble: (...args: unknown[]) => h.bubbles.push(args),
            showConfirm: (...args: unknown[]) => h.confirms.push(args)
        }),
        useFriends: () => ({ friends: h.friends })
    };
});

import { GroupInvitationsView } from './GroupInvitationsView';

const fire = (name: string, parser: unknown) => act(() => h.handlers.get(name)?.({ getParser: () => parser }));
const sent = (name: string) => h.sent.filter((composer) => composer.constructor.name === name).map((composer) => composer.args);
const button = (name: string | RegExp) => screen.getByRole('button', { name });

const GROUP = { groupId: 7, name: 'Builders', description: 'We build', badgeCode: 'b05', memberCount: 12, role: 0, homeRoomId: 300 };

const added = (invitationId: number, roomId: number, inviterId = 0, inviterName = '') => ({
    added: true,
    changeType: 0,
    invitationId,
    groupId: 7,
    pendingCount: 1,
    roomId,
    group: { ...GROUP, groupId: invitationId * 10, name: `Group ${invitationId}` },
    inviterId,
    inviterName
});

const actionResult = (invitationId: number, action: number, resultCode = 0, stillExists = false, pendingCount: number | null = 0) => ({
    invitationId,
    groupId: invitationId * 10,
    action,
    resultCode,
    invitationStillExists: stillExists,
    pendingCount,
    group: null
});

describe('group invitation windows', () => {
    beforeEach(() => {
        h.handlers.clear();
        h.sent.length = 0;
        h.bubbles.length = 0;
        h.confirms.length = 0;
        h.friends = [
            { id: 45, name: 'zoe', figure: '' },
            { id: 44, name: 'Ann', figure: '' }
        ];
        useGroupInvitationsStore.getState().reset();
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    afterEach(() => cleanup());

    it('shows a popup for an invitation made in a room, "by WIRED" for inviter 0, and answers it', () => {
        render(<GroupInvitationsView />);

        fire('GroupInvitationChangedEvent', added(81, 55));

        const popup = screen.getByRole('dialog', { name: 'Group invitation' });

        expect(within(popup).getByText('Group 81')).toBeInTheDocument();
        expect(within(popup).getByText('Invited by WIRED')).toBeInTheDocument();
        expect(useGroupInvitationsStore.getState().pendingCount).toBe(1);

        fireEvent.click(within(popup).getByRole('button', { name: 'Accept' }));

        expect(sent('RespondGroupInvitationComposer')).toEqual([[81, 0]]);
        expect(within(popup).getByRole('button', { name: 'Accept' })).toBeDisabled();

        fire('GroupInvitationActionResultEvent', actionResult(81, 0));

        expect(screen.queryByRole('dialog', { name: 'Group invitation' })).toBeNull();
        expect(h.bubbles).toEqual([]);
    });

    it('only bubbles an invitation from no room, with the invitations link', () => {
        render(<GroupInvitationsView />);

        fire('GroupInvitationChangedEvent', added(81, 0, 9, 'Ann'));

        expect(screen.queryByRole('dialog', { name: 'Group invitation' })).toBeNull();
        expect(h.bubbles).toEqual([['You received a new group invitation', 'info', null, 'groups/invites']]);
    });

    it('shows a failed answer inside the popup while the invitation stays, and "later" moves to the next', () => {
        render(<GroupInvitationsView />);

        fire('GroupInvitationChangedEvent', added(81, 55));
        fire('GroupInvitationChangedEvent', added(82, 55, 9, 'Ann'));
        fireEvent.click(button('Reject'));
        fire('GroupInvitationActionResultEvent', actionResult(81, 1, 8, true, 2));

        expect(screen.getByRole('alert')).toHaveTextContent('That failed right now. Please try again.');

        fireEvent.click(button('Decide later'));

        expect(screen.getByText('Group 82')).toBeInTheDocument();
        expect(screen.getByText('Invited by Ann')).toBeInTheDocument();
    });

    it('stops popups of the room for the session when asked', () => {
        render(<GroupInvitationsView />);

        fire('GroupInvitationChangedEvent', added(81, 55));
        fireEvent.click(screen.getByRole('checkbox', { name: "Don't show again this session" }));
        fireEvent.click(button('Decide later'));
        fire('GroupInvitationChangedEvent', added(82, 55));

        expect(screen.queryByRole('dialog', { name: 'Group invitation' })).toBeNull();
        expect(h.bubbles).toHaveLength(1);
    });

    it('asks the invitation setting once and saves a new choice', async () => {
        const { openGroupInvitationSettings } = await import('../../../../hooks/groups/useGroupInvitationActions');

        render(<GroupInvitationsView />);
        act(() => openGroupInvitationSettings());
        act(() => openGroupInvitationSettings());

        expect(sent('GetGroupInvitationSettingsComposer')).toHaveLength(1);

        fire('GroupInvitationSettingsEvent', { resultCode: 0, mode: 0 });
        selectOption(screen.getByRole('combobox', { name: 'Allow group invitations from:' }), 'Nobody');

        expect(sent('SaveGroupInvitationSettingsComposer')).toEqual([[2]]);
    });

    it('invites friends, sorted by name, and marks them sent on the answer', () => {
        render(<GroupInvitationsView />);
        act(() => useGroupInvitationsStore.getState().openInviteFriends(7, 'Builders', 'b05'));

        const list = screen.getByTestId('group-invite-friends-list');

        expect(
            within(list)
                .getAllByRole('button', { name: /Ann|zoe/ })
                .map((entry) => entry.textContent)
        ).toEqual(['', 'Ann', '', 'zoe']);

        fireEvent.click(within(list).getAllByRole('button', { name: 'Invite' })[0]);

        expect(sent('InviteFriendToGroupComposer')).toEqual([[7, 44]]);
        expect(within(list).getByRole('button', { name: 'Sending...' })).toBeDisabled();

        fire('GroupInvitationSentEvent', { groupId: 7, userId: 44, resultCode: 0 });

        expect(within(list).getByRole('button', { name: 'Invited' })).toBeDisabled();
        expect(h.bubbles.at(-1)).toEqual(['Group invitation sent', 'info', null, null]);
    });

    it('opens invite friends for a manager on the group details a link waits for, and refuses the others', async () => {
        const { requestInviteFriends } = await import('../../../../hooks/groups/useGroupInvitationActions');

        render(<GroupInvitationsView />);
        act(() => requestInviteFriends(7));

        expect(sent('GroupInformationComposer')).toHaveLength(1);

        fire('GroupInformationEvent', { id: 7, title: 'Builders', badge: 'b05', isOwner: false, isAdmin: false });

        expect(screen.queryByTestId('group-invite-friends-list')).toBeNull();
        expect(h.bubbles.at(-1)?.[0]).toBe("You don't have permission to do that.");

        act(() => requestInviteFriends(7));
        fire('GroupInformationEvent', { id: 7, title: 'Builders', badge: 'b05', isOwner: false, isAdmin: true });

        expect(screen.getByTestId('group-invite-friends-list')).toBeInTheDocument();
    });
});
