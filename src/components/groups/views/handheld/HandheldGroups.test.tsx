import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DESKTOP_LAYOUT } from '../../../../api/handheld/handheldLayout';
import { useHandheldStore } from '../../../../state/handheldStore';

const h = vi.hoisted(() => ({
    handlers: new Map<string, (event: unknown) => void>(),
    sent: [] as { constructor: { name: string }; args: unknown[] }[],
    links: [] as string[],
    confirms: [] as unknown[][],
    calls: [] as string[],
    leaves: [] as number[],
    trackers: [] as { linkReceived: (url: string) => void; eventUrlPrefix: string }[],
    hasClub: true,
    admin: true,
    staff: false,
    // The renderer's user data snapshot: one stable object per state, security level 5 while `staff` is on.
    userData: { player: { userId: 1, userName: 'Me', securityLevel: 0 }, staff: { userId: 1, userName: 'Me', securityLevel: 5 } }
}));

// Every packet is a named class that keeps its arguments, so a test can read what was sent.
vi.mock('@octane/renderer', async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const target: Record<string, unknown> = {
        ...actual,
        CreateLinkEvent: (link: string) => h.links.push(link),
        AddLinkEventTracker: (tracker: (typeof h.trackers)[number]) => h.trackers.push(tracker),
        RemoveLinkEventTracker: (tracker: (typeof h.trackers)[number]) => h.trackers.splice(h.trackers.indexOf(tracker), 1),
        GroupInformationComposer: class GroupInformationComposer {
            args: unknown[];
            constructor(...args: unknown[]) {
                this.args = args;
            }
        },
        GroupRank: { OWNER: 0, ADMIN: 1, MEMBER: 2, REQUESTED: 3, DELETED: 4, BLOCKED: 4, INVITED: 5 },
        GroupInvitationAction: { ACCEPT: 0, REJECT: 1, CANCEL: 2, REJECT_ALL: 3 },
        GetSessionDataManager: () => ({
            userId: 1,
            userName: 'Me',
            hasSecurity: () => h.staff,
            getUserDataSnapshot: () => (h.staff ? h.userData.staff : h.userData.player)
        })
    };

    return new Proxy(target, {
        has: (t, k) => (typeof k === 'string' && k !== 'then' ? true : k in t),
        get: (t, k) => {
            if (typeof k !== 'string' || k === 'then') return t[k as string];
            if (!(k in t)) {
                t[k] = {
                    [k]: class {
                        args: unknown[];
                        constructor(...args: unknown[]) {
                            this.args = args;
                        }
                    }
                }[k];
            }

            return t[k];
        }
    });
});

vi.mock('../../../../api', async () => {
    const actual = await vi.importActual<typeof import('../../../../api')>('../../../../api');

    return {
        ...actual,
        SendMessageComposer: (composer: { constructor: { name: string }; args: unknown[] }) => h.sent.push(composer),
        CreateLinkEvent: (link: string) => h.links.push(link),
        HasHabboClub: () => h.hasClub,
        GetConfigurationValue: (_key: string, fallback: unknown) => fallback,
        GetUserProfile: (id: number) => h.calls.push(`profile:${id}`),
        GetGroupMembers: (id: number, level = 0) => h.calls.push(`members:${id}:${level}`),
        GetGroupManager: (id: number) => h.calls.push(`manage:${id}`),
        TryJoinGroup: (id: number) => h.calls.push(`join:${id}`),
        TryVisitRoom: (id: number) => h.calls.push(`visit:${id}`),
        LocalizeText: (key: string) => key
    };
});
vi.mock('../../../../api/utils/LocalizeText', () => ({ LocalizeText: (key: string) => key }));
vi.mock('../../../../api/utils/localizeWithFallback', () => ({ localizeWithFallback: (_key: string, fallback: string) => fallback }));

vi.mock('../../../../common', async () => {
    const actual = await vi.importActual<typeof import('../../../../common')>('../../../../common');

    return {
        ...actual,
        LayoutBadgeImageView: ({ badgeCode }: { badgeCode: string }) => <i className="badge-image" data-code={badgeCode} />,
        LayoutAvatarImageView: () => <i className="avatar-image" />
    };
});

const CUSTOMIZE = {
    badgeBases: [1, 2, 3].map((id) => ({ id, images: [] })),
    badgeSymbols: [10, 11, 12, 13].map((id) => ({ id, images: [] })),
    badgePartColors: [
        { id: 1, color: 'ffffff' },
        { id: 2, color: 'cc0000' },
        { id: 3, color: '0066cc' }
    ],
    groupColorsA: [
        { id: 21, color: 'ffd700' },
        { id: 22, color: '008000' }
    ],
    groupColorsB: [
        { id: 31, color: 'ffffff' },
        { id: 32, color: '000000' }
    ]
};

vi.mock('../../../../hooks', async () => {
    const actual = await vi.importActual<typeof import('../../../../hooks')>('../../../../hooks');

    return {
        ...actual,
        useMessageEvent: (type: { name: string }, handler: (event: unknown) => void) => {
            h.handlers.set(type.name, handler);
        },
        useNotificationActions: () => ({
            showConfirm: (...args: unknown[]) => h.confirms.push(args),
            simpleAlert: (...args: unknown[]) => h.confirms.push(args)
        }),
        useGroup: () => ({ groupCustomize: CUSTOMIZE }),
        useGroupLeave: (groupId: number) => () => h.leaves.push(groupId),
        useGroupMemberRemoval: () => ({
            request: (groupId: number, userId: number) => {
                h.calls.push(`remove-request:${groupId}:${userId}`);

                return true;
            },
            claimReply: () => null,
            isCurrentSession: () => true
        })
    };
});

import { GroupBadgePart } from '../../../../api';
import { GroupCreatedView } from '../GroupCreatedView';
import { GroupCreatorView } from '../GroupCreatorView';
import { GroupHcRequiredView } from '../GroupHcRequiredView';
import { GroupInformationStandaloneView } from '../GroupInformationStandaloneView';
import { GroupManagerView } from '../GroupManagerView';
import { GroupMembersView } from '../GroupMembersView';

const fire = (name: string, parser: unknown) => act(() => h.handlers.get(name)?.({ getParser: () => parser }));
const sent = (name: string) => h.sent.filter((composer) => composer.constructor.name === name);
const button = (name: string | RegExp) => screen.getByRole('button', { name });

const SETTINGS = {
    id: 7,
    title: 'Pool Club',
    description: 'Swim',
    roomId: 70,
    state: 0,
    canMembersDecorate: true,
    hasForum: false,
    membersCount: 12,
    colorA: 21,
    colorB: 31,
    badgeParts: new Map([
        [0, { isBase: true, key: 1, color: 1, position: 4 }],
        [1, { isBase: false, key: 10, color: 2, position: 0 }],
        [2, { isBase: false, key: 0, color: 1, position: 0 }],
        [3, { isBase: false, key: 0, color: 1, position: 0 }],
        [4, { isBase: false, key: 0, color: 1, position: 0 }]
    ])
};

const INFO = {
    id: 7,
    title: 'Pool Club',
    description: 'Swim with us',
    badge: 'b01010s10020',
    createdAt: '1-1-2026',
    ownerName: 'Lotte',
    membersCount: 12,
    pendingRequestsCount: 0,
    type: 0,
    membershipType: 0,
    isOwner: false,
    isAdmin: false,
    canMembersDecorate: false,
    hasForum: true,
    roomId: 70,
    flag: true
};

const member = (id: number, rank: number, name = `User${id}`, invitationId = 0) => ({ id, rank, name, figure: '', joinedAt: '2-2-2026', invitationId });

const MEMBERS = (overrides: Record<string, unknown> = {}) => ({
    groupId: 7,
    groupTitle: 'Pool Club',
    badge: 'b01',
    admin: h.admin,
    query: '',
    pageIndex: 0,
    pageSize: 14,
    level: 0,
    totalMembersCount: 30,
    result: [member(1, 1, 'Me'), member(2, 0, 'Lotte'), member(3, 2, 'Sam'), member(4, 3, 'Kim')],
    ...overrides
});

const openMembers = (overrides: Record<string, unknown> = {}) => {
    render(<GroupMembersView />);
    act(() => h.trackers.find((tracker) => tracker.eventUrlPrefix === 'group-members/')?.linkReceived('group-members/7/0'));
    fire('GroupMembersEvent', MEMBERS(overrides));
};

const openInfo = (overrides: Record<string, unknown> = {}) => {
    render(<GroupInformationStandaloneView />);
    fire('GroupInformationEvent', { ...INFO, ...overrides });
};

describe('groups on a phone', () => {
    beforeEach(() => act(() => useHandheldStore.setState({ layout: { active: true, orientation: 'portrait' } })));

    afterEach(() => {
        cleanup();
        h.sent.length = 0;
        h.links.length = 0;
        h.confirms.length = 0;
        h.calls.length = 0;
        h.leaves.length = 0;
        h.handlers.clear();
        h.hasClub = true;
        h.admin = true;
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
    });

    describe('the creator', () => {
        const openCreator = () => {
            render(<GroupCreatorView onClose={vi.fn()} />);
            fire('GroupBuyDataEvent', { availableRooms: new Map([[70, 'Pool']]), groupCost: 10, badgeParts: [] });
        };

        it('is a sheet with the steps as a bar and asks for a name and a room before going on', () => {
            openCreator();

            const steps = screen.getByRole('list', { name: 'Steps' });

            expect(within(steps).getAllByRole('listitem')).toHaveLength(4);
            expect(within(steps).getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step');
            expect(document.querySelector('.octane-group-native')).toBeNull();

            fireEvent.click(button('group.create.nextstep'));

            // The identity step's own check raises its alert, now a centred card, and the step stays.
            expect(screen.getByTestId('group-alert')).toHaveTextContent('group.edit.error.no.name.or.room.selected');
            expect(screen.getByTestId('group-identity')).toBeInTheDocument();
        });

        it('walks through the steps and buys with the same packet, showing the price and the Club strip', () => {
            h.hasClub = false;
            openCreator();

            fireEvent.change(screen.getByLabelText('group.edit.name'), { target: { value: 'Pool Club' } });
            act(() => {
                fireEvent.click(screen.getByRole('combobox'));
            });
            const option = screen.getByRole('option', { name: 'Pool' });
            fireEvent.pointerDown(option);
            fireEvent.click(option);
            fireEvent.click(button('group.create.nextstep'));

            expect(screen.getByTestId('group-badge')).toBeInTheDocument();
            fireEvent.click(button('group.create.nextstep'));
            expect(screen.getByTestId('group-colors')).toBeInTheDocument();
            fireEvent.click(button('group.create.nextstep'));
            expect(screen.getByTestId('group-confirm')).toBeInTheDocument();

            fireEvent.click(screen.getByTestId('group-vip'));
            expect(h.links).toContain('habboUI/open/hccenter');

            fireEvent.click(button('group.create.confirm.buy: 10'));

            const [buy] = sent('GroupBuyComposer');

            expect(buy.args.slice(0, 5)).toEqual(['Pool Club', '', 70, 21, 31]);

            fireEvent.click(button('group.create.previousstep'));
            expect(screen.getByTestId('group-colors')).toBeInTheDocument();
        });

        it('edits a badge layer from its chips: shape, colour and place', () => {
            openCreator();
            fireEvent.change(screen.getByLabelText('group.edit.name'), { target: { value: 'Pool' } });
            fireEvent.click(screen.getByRole('combobox'));
            const option = screen.getByRole('option', { name: 'Pool' });
            fireEvent.pointerDown(option);
            fireEvent.click(option);
            fireEvent.click(button('group.create.nextstep'));

            fireEvent.click(button('group.edit.badge.symbol 2'));
            fireEvent.click(button('group.edit.badge.symbol 2 12'));
            fireEvent.click(button('group.edit.badge.colors #0066cc'));
            fireEvent.click(button('group.edit.badge.position 9'));

            const preview = screen.getByTestId('group-badge').querySelector('.octane-handheld-groups__preview .badge-image');

            expect(preview.getAttribute('data-code')).toContain(GroupBadgePart.getCode(GroupBadgePart.SYMBOL, 12, 3, 8));
            expect(button('group.edit.badge.position 9')).toHaveAttribute('aria-pressed', 'true');
        });
    });

    describe('the manager', () => {
        const openManager = () => {
            render(<GroupManagerView />);
            fire('GroupSettingsEvent', SETTINGS);
        };

        it('has the four tabs as pills and saves the tab on screen with the same packet', () => {
            openManager();

            expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
                'group.edit.tab.1',
                'group.edit.tab.2',
                'group.edit.tab.3',
                'group.edit.tab.5'
            ]);

            fireEvent.change(screen.getByLabelText('group.edit.name'), { target: { value: 'Pool Club 2' } });
            fireEvent.click(button('Save'));

            expect(sent('GroupSaveInformationComposer')[0].args).toEqual([7, 'Pool Club 2', 'Swim']);

            fireEvent.click(screen.getByTestId('group-members-link'));
            expect(h.calls).toContain('members:7:0');
        });

        it('saves the left tab on a change of tab, and asks before switching the forum off', () => {
            openManager();
            fireEvent.click(screen.getByRole('tab', { name: 'group.edit.tab.3' }));
            fireEvent.click(button('group.edit.color.primary.color #008000'));
            fireEvent.click(screen.getByRole('tab', { name: 'group.edit.tab.5' }));

            expect(sent('GroupSaveColorsComposer')[0].args).toEqual([7, 22, 31]);
            expect(screen.getByTestId('group-settings')).toBeInTheDocument();

            fireEvent.click(screen.getByRole('checkbox', { name: 'Enable / Disable group forum' }));
            expect(h.confirms).toHaveLength(0);
            fireEvent.click(screen.getByRole('checkbox', { name: 'Enable / Disable group forum' }));
            expect(h.confirms).toHaveLength(1);

            fireEvent.click(screen.getByRole('radio', { name: 'group.edit.settings.type.exclusive.label' }));
            fireEvent.click(button('Save'));
            expect(sent('GroupSavePreferencesComposer')[0].args).toEqual([7, 1, 0, true, false]);
        });

        it('lets the admins invite only while the group is private, and keeps the choice otherwise', () => {
            openManager();
            fireEvent.click(screen.getByRole('tab', { name: 'group.edit.tab.5' }));

            const invitations = () => screen.getByRole('checkbox', { name: 'Allow admins to invite users when the group is private' });

            expect(invitations()).toHaveAttribute('aria-disabled', 'true');
            fireEvent.click(screen.getByRole('radio', { name: 'group.edit.settings.type.private.label' }));
            fireEvent.click(invitations());
            fireEvent.click(button('Save'));
            expect(sent('GroupSavePreferencesComposer').at(-1).args).toEqual([7, 2, 0, false, true]);

            fireEvent.click(screen.getByRole('radio', { name: 'group.edit.settings.type.regular.label' }));
            expect(invitations()).toHaveAttribute('aria-checked', 'true');
            fireEvent.click(button('Save'));
            expect(sent('GroupSavePreferencesComposer').at(-1).args).toEqual([7, 0, 0, false, true]);
        });

        it('resets the colours to how the manager opened, also after a save', () => {
            openManager();
            fireEvent.click(screen.getByRole('tab', { name: 'group.edit.tab.3' }));
            fireEvent.click(button('group.edit.color.primary.color #008000'));
            fireEvent.click(button('Save'));
            expect(sent('GroupSaveColorsComposer').at(-1).args).toEqual([7, 22, 31]);

            fireEvent.click(button('group.edit.reset.color'));
            fireEvent.click(button('Save'));
            expect(sent('GroupSaveColorsComposer').at(-1).args).toEqual([7, 21, 31]);
        });
    });

    describe('the members', () => {
        it('shows cards with rank and date, and lists as chips (pending and blocked for admins)', () => {
            openMembers();

            expect(screen.getByTestId('group-member-2')).toHaveTextContent('Owner');
            expect(screen.getByTestId('group-member-3')).toHaveTextContent('group.members.since');
            expect(screen.getAllByRole('button', { pressed: true }).map((chip) => chip.textContent)).toEqual(['group.members.search.all']);
            expect(button('group.members.search.pending')).toBeInTheDocument();
            expect(button('Show blocked users')).toBeInTheDocument();

            fireEvent.click(button('group.members.search.admins'));
            expect(button('group.members.search.admins')).toHaveAttribute('aria-pressed', 'true');
        });

        it('puts the admin actions behind "..." and runs the desktop handlers', () => {
            openMembers();

            fireEvent.click(button('Member actions: Sam'));

            const menu = screen.getByTestId('group-member-menu');

            expect(
                within(menu)
                    .getAllByRole('button')
                    .map((row) => row.textContent)
            ).toEqual(['', 'Open profile', 'group.members.giverights', 'Block from group', 'group.members.kick']);

            fireEvent.click(within(menu).getByRole('button', { name: 'group.members.giverights' }));
            expect(sent('GroupAdminGiveComposer')[0].args).toEqual([7, 3]);
            expect(screen.queryByTestId('group-member-menu')).toBeNull();

            fireEvent.click(button('Member actions: Sam'));
            fireEvent.click(within(screen.getByTestId('group-member-menu')).getByRole('button', { name: 'group.members.kick' }));
            expect(h.calls).toContain('remove-request:7:3');

            // Yourself: no kick, no block; the owner: no menu at all beyond rights (none).
            fireEvent.click(button('Member actions: Me'));
            expect(within(screen.getByTestId('group-member-menu')).queryByRole('button', { name: 'group.members.kick' })).toBeNull();
            expect(screen.queryByRole('button', { name: 'Member actions: Lotte' })).toBeNull();
        });

        it('answers a request on its card and accepts everybody from the pending list', () => {
            openMembers();
            fireEvent.click(button('group.members.accept: Kim'));
            expect(sent('GroupMembershipAcceptComposer')[0].args).toEqual([7, 4]);
            fireEvent.click(button('group.members.reject: Kim'));
            expect(sent('GroupMembershipDeclineComposer')[0].args).toEqual([7, 4]);

            fireEvent.click(button('group.members.search.pending'));
            fire('GroupMembersEvent', MEMBERS({ level: 2, result: [member(4, 3, 'Kim')] }));
            fireEvent.click(screen.getByTestId('group-accept-all'));
            expect(sent('ApproveAllMembershipRequestsMessageComposer')).toHaveLength(1);
        });

        it('shows no actions to a member who does not manage the group, and pages with 44 px buttons', () => {
            h.admin = false;
            openMembers();

            expect(screen.queryByRole('button', { name: /Member actions/ })).toBeNull();
            expect(screen.queryByRole('button', { name: 'group.members.search.pending' })).toBeNull();
            expect(button('Previous page')).toBeDisabled();

            fireEvent.click(button('Next page'));
            // The page asked for moves at once (the request itself goes out on the desktop's throttle).
            expect(button('Previous page')).toBeEnabled();
        });
    });

    describe('the details', () => {
        it('shows the group and joins a regular group', () => {
            openInfo();

            expect(screen.getByTestId('group-info')).toHaveTextContent('Pool Club');
            expect(screen.queryByTestId('group-info-manage')).toBeNull();
            expect(screen.queryByTestId('group-info-delete')).toBeNull();

            fireEvent.click(screen.getByTestId('group-info-action'));
            expect(h.calls).toContain('join:7');

            fireEvent.click(screen.getByTestId('group-info-forum'));
            expect(h.links).toContain('groupforum/7');
            fireEvent.click(screen.getByTestId('group-info-members'));
            expect(h.calls).toContain('members:7:0');
        });

        it('gives the owner manage, delete (with its confirm) and the pending requests', () => {
            openInfo({ isOwner: true, membershipType: 1, pendingRequestsCount: 3 });

            expect(screen.queryByTestId('group-info-action')).toBeNull();
            fireEvent.click(screen.getByTestId('group-info-manage'));
            expect(h.calls).toContain('manage:7');
            fireEvent.click(screen.getByTestId('group-info-pending'));
            expect(h.calls).toContain('members:7:2');

            fireEvent.click(screen.getByTestId('group-info-delete'));
            expect(h.confirms).toHaveLength(1);
            act(() => (h.confirms[0][1] as () => void)());
            expect(sent('GroupDeleteComposer')[0].args).toEqual([7]);
        });

        it('leaves as a member, asks to join an exclusive group, and offers nothing for a private one', () => {
            openInfo({ membershipType: 1 });
            fireEvent.click(screen.getByTestId('group-info-action'));
            expect(h.leaves).toEqual([7]);
            cleanup();

            openInfo({ type: 1 });
            expect(screen.getByTestId('group-info-action')).toHaveTextContent('group.requestmembership');
            cleanup();

            openInfo({ type: 2 });
            expect(screen.queryByTestId('group-info-action')).toBeNull();
            cleanup();

            h.staff = true;
            openInfo({ type: 2 });
            expect(screen.getByTestId('group-info-delete')).toBeInTheDocument();
            h.staff = false;
        });
    });

    describe('the small windows', () => {
        it('are centred cards with the same buttons', () => {
            const onClose = vi.fn();

            render(<GroupHcRequiredView onClose={onClose} />);
            fireEvent.click(button('group.hcrequired.moreinfo'));
            expect(h.links).toContain('habboUI/open/hccenter');
            fireEvent.click(button('group.hcrequired.join'));
            expect(h.links.some((link) => link.startsWith('catalog/open/'))).toBe(true);
            expect(onClose).toHaveBeenCalledTimes(1);
            cleanup();

            render(<GroupCreatedView onClose={onClose} />);
            expect(screen.getByTestId('group-created')).toBeInTheDocument();
            fireEvent.click(button('group.created.ok'));
            expect(onClose).toHaveBeenCalledTimes(2);
        });
    });

    it('hides the invite buttons when only the owner invites, and asks a changed group again', () => {
        openInfo({ isAdmin: true, membershipType: 1 });
        expect(screen.getByTestId('group-info-invite-friends')).toBeInTheDocument();

        fire('GroupDetailsChangedMessageEvent', { groupId: 8 });
        expect(sent('GroupInformationComposer')).toHaveLength(0);
        fire('GroupDetailsChangedMessageEvent', { groupId: 7 });
        expect(sent('GroupInformationComposer')[0].args).toEqual([7, false]);

        fire('GroupInformationEvent', { ...INFO, isAdmin: true, membershipType: 1, ownerOnlyInvitations: true });
        expect(screen.queryByTestId('group-info-invite-friends')).toBeNull();
    });

    it('leaves the desktop windows as they are', () => {
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
        openInfo();

        expect(screen.queryByTestId('group-info')).toBeNull();
        expect(document.querySelector('.octane-group-info')).not.toBeNull();
        cleanup();

        render(<GroupManagerView />);
        fire('GroupSettingsEvent', SETTINGS);
        expect(document.querySelector('.octane-group-native')).not.toBeNull();
        expect(document.querySelector('.octane-handheld-groups')).toBeNull();
    });

    it('lists the invited users of a group for its managers, each with a cancel', () => {
        openMembers({ result: [member(5, 5, 'Bob', 81)] });

        const card = screen.getByTestId('group-member-5');

        expect(within(card).getByText('Invited')).toBeInTheDocument();
        expect(within(card).getByText('Invited on 2-2-2026')).toBeInTheDocument();
        expect(within(screen.getByRole('group', { name: 'Member lists' })).getByRole('button', { name: 'Show all invited users' })).toBeInTheDocument();

        fireEvent.click(within(card).getByRole('button', { name: 'Cancel invitation: Bob' }));

        expect(sent('CancelGroupInvitationComposer').map((composer) => composer.args)).toEqual([[7, 81]]);
    });

    it('cancels an invitation from the desktop members window and refreshes on the answer', () => {
        act(() => useHandheldStore.setState({ layout: DESKTOP_LAYOUT }));
        openMembers({ result: [member(5, 5, 'Bob', 82)] });

        fireEvent.click(button('Cancel invitation'));

        expect(sent('CancelGroupInvitationComposer').map((composer) => composer.args)).toEqual([[7, 82]]);
        expect(screen.queryByRole('button', { name: 'group.members.kick' })).toBeNull();
        expect(button('Invite friends')).toBeInTheDocument();
    });
});
