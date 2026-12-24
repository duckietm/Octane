import { localizeWithFallback } from '../utils/localizeWithFallback';

/*
 * The texts of AIR's groups overview window (groups_overview, GroupsView, GroupRowView): every key is AIR's own, each
 * with the English text for a hotel whose external texts lack it.
 */

const LIST_FALLBACKS: Record<number, string> = {
    0: 'All my groups',
    1: 'Groups I own',
    2: 'Groups I manage',
    3: 'Group invitations',
    4: 'Trending groups',
    5: 'New groups'
};

const LIST_DESCRIPTION_FALLBACKS: Record<number, string> = {
    0: 'All the groups you are a member of in one place',
    1: "You're the boss of these, don't let anyone tell you otherwise!",
    2: 'Groups where you have admin rights.',
    3: 'Your invitations stay here until you accept or reject them',
    4: 'These groups have been growing lately! Will you join too?',
    5: 'Discover freshly created groups!'
};

const SORT_TEXTS: Record<number, [string, string]> = {
    0: ['groups.sort.name_ascending', 'Alphabetical [A-Z]'],
    1: ['groups.sort.name_descending', 'Alphabetical [Z-A]'],
    2: ['groups.sort.oldest_join', 'Oldest join date'],
    3: ['groups.sort.newest_join', 'Newest join date'],
    4: ['groups.sort.member_count', 'Member count (highest first)'],
    5: ['groups.sort.member_count_lowest', 'Member count (lowest first)']
};

const ROLE_FALLBACKS: Record<number, string> = {
    1: 'Member',
    2: 'Admin',
    3: 'Owner'
};

/** The empty text of a list: trending and newest have their own when a search finds nothing. */
const emptyText = (listType: number, query: string): string => {
    if (query.length > 0 && (listType === 4 || listType === 5)) {
        return localizeWithFallback(
            `groups.empty.search.${listType}`,
            listType === 4 ? 'No trending groups match your search' : 'No new groups match your search'
        );
    }

    return localizeWithFallback('groups.empty', 'No groups found');
};

export const GroupsOverviewText = {
    title: () => localizeWithFallback('groups.title', 'Groups'),
    list: (listType: number) => localizeWithFallback(`groups.list.${listType}`, LIST_FALLBACKS[listType] ?? ''),
    listDescription: (listType: number) => localizeWithFallback(`groups.list.description.${listType}`, LIST_DESCRIPTION_FALLBACKS[listType] ?? ''),
    discover: () => localizeWithFallback('groups.navigation.discover', 'Discover'),
    yours: () => localizeWithFallback('groups.navigation.yours', 'Your groups'),
    search: () => localizeWithFallback('groups.search', 'Search by group name...'),
    sortBy: () => localizeWithFallback('groups.sort', 'Sort by'),
    sort: (sortOrder: number) => localizeWithFallback(...(SORT_TEXTS[sortOrder] ?? SORT_TEXTS[3])),
    loading: () => localizeWithFallback('groups.loading', 'Loading groups...'),
    empty: emptyText,
    page: (page: number, pages: number, total: number) =>
        localizeWithFallback(
            'groups.page',
            `${total} groups · Page ${page} of ${pages}`,
            ['page', 'pages', 'total'],
            [page.toString(), pages.toString(), total.toString()]
        ),
    previous: () => localizeWithFallback('groups.previous', 'Previous'),
    next: () => localizeWithFallback('groups.next', 'Next'),
    details: () => localizeWithFallback('groups.details', 'View group'),
    homeRoom: () => localizeWithFallback('groups.home_room', 'Go to home room'),
    members: (count: number) => localizeWithFallback('groups.members', `${count} members`, ['count'], [count.toString()]),
    role: (role: number) => localizeWithFallback(`groups.role.${role}`, ROLE_FALLBACKS[role] ?? ''),
    invitedRole: () => localizeWithFallback('groups.role.invited', 'Invited'),
    created: (date: string) => localizeWithFallback('groups.created', `Created on ${date}`, ['date'], [date]),
    create: () => localizeWithFallback('groups.create', 'Create group'),
    createHcRequired: () => localizeWithFallback('groups.create.hc_required', 'You need HC to create a group'),
    byUser: (name: string) => localizeWithFallback('groups.invitation.by_user', `From ${name}`, ['name'], [name]),
    settings: () => localizeWithFallback('groups.settings.title', 'Settings')
};

/** The texts of the group information window that AIR's group_info layout has no key for; English when the hotel lacks one. */
export const GroupInformationText = {
    homeRoom: () => GroupsOverviewText.homeRoom(),
    members: () => localizeWithFallback('group.info.members', 'Members'),
    forum: () => localizeWithFallback('group.info.forum', 'Group forum'),
    forumDescription: () => localizeWithFallback('group.info.forum.description', 'Join discussions'),
    notMember: () => localizeWithFallback('group.info.not_member', 'Not a member yet')
};

/** The invitation setting of a private group (group manager, Settings). */
export const GroupSettingsText = {
    invitations: () => localizeWithFallback('group.edit.settings.invitations.caption', 'Group invitations'),
    allowPrivateInvitations: () =>
        localizeWithFallback('group.edit.settings.invitations.allow_private', 'Allow admins to invite users when the group is private')
};

/** How a row of the overview looks (AIR GroupRowView.updateGroup). */
export interface GroupsOverviewRowLook {
    /** The role badge: "Invited" on an invitation, else the player's role; null without one. */
    role: { text: string; tone: 'invited' | 'owner' | 'admin' | 'member' } | null;
    /** The line under the separator: the creation date (newest) or who invited (invitations); null without one. */
    metadata: string | null;
    /** The tooltip of that line (the inviter's name in full). */
    metadataTooltip: string | null;
    showHomeRoom: boolean;
    isInvitation: boolean;
}

const ROLE_TONES = { 1: 'member', 2: 'admin', 3: 'owner' } as const;

export const getGroupsOverviewRowLook = (
    row: { role: number; homeRoomId: number; invitationId: number; inviterId: number; inviterName: string; creationDate: string },
    listType: number
): GroupsOverviewRowLook => {
    const isInvitation = row.invitationId !== 0;
    const tone = ROLE_TONES[row.role as keyof typeof ROLE_TONES];
    const role = isInvitation
        ? { text: GroupsOverviewText.invitedRole(), tone: 'invited' as const }
        : tone
          ? { text: GroupsOverviewText.role(row.role), tone }
          : null;
    let metadata: string | null = null;
    let metadataTooltip: string | null = null;

    if (listType === 5) metadata = GroupsOverviewText.created(row.creationDate);
    else if (isInvitation) {
        if (row.inviterId === 0) metadata = localizeWithFallback('groups.invitation.by_wired', 'Invited by WIRED');
        else if (!row.inviterName) metadata = localizeWithFallback('groups.invitation.by_user_unavailable', 'Invited by a Habbo');
        else {
            metadata = GroupsOverviewText.byUser(row.inviterName);
            metadataTooltip = localizeWithFallback('groups.invitation.by_user.tooltip', `Invited by ${row.inviterName}`, ['name'], [row.inviterName]);
        }
    }

    return { role, metadata, metadataTooltip, showHomeRoom: listType !== 3 && row.homeRoomId > 0, isInvitation };
};
