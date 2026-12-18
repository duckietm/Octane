import { localizeWithFallback } from '../utils/localizeWithFallback';

/*
 * The texts of AIR's group invitations (groups.invitation.*, groups.result.*, groups.invite_friends.*, groups.settings.*),
 * each with the English text the hotel's external texts carry, for a hotel without them.
 */

/** groups.result.N: why an invitation action, list or setting failed (codes 1..14). */
const GROUP_RESULT_FALLBACKS: Record<number, string> = {
    1: 'This invitation is no longer available.',
    2: 'This group is no longer available.',
    3: "You don't have permission to do that.",
    4: 'This group is full. Try accepting the invitation later.',
    5: 'You have reached the maximum number of group memberships.',
    6: 'Your membership level does not allow you to join another group.',
    7: 'This request is invalid. Please reopen the window.',
    8: 'That failed right now. Please try again.',
    9: 'You are already a member of this group.',
    10: 'Group invitations are not available in this room.',
    11: "This user's settings do not allow your invitation.",
    12: 'This user already has a pending invitation to this group.',
    13: 'You can only invite friends from this window.',
    14: 'Too many invitations sent. Please try again later.'
};

/** groups.invite_friends.result.N: why an invite (2711 / 1451) failed (codes 1..16). */
const INVITE_RESULT_FALLBACKS: Record<number, string> = {
    1: 'This user is no longer available.',
    2: 'This group is no longer available.',
    3: 'Only the owner and admins can invite to this group.',
    4: 'This group is full.',
    5: 'This user has reached the maximum number of group memberships.',
    6: "This user's membership level does not allow another group.",
    7: 'This invitation request is invalid. Please reopen the window.',
    8: 'The invitation could not be sent right now. Please try again.',
    9: 'This user is already a member of this group.',
    10: 'Group invitations are not available in this room.',
    11: "This user's settings do not allow your invitation.",
    12: 'This user already has a pending invitation to this group.',
    13: 'You can only invite friends from this window.',
    14: 'Too many invitations sent. Please try again later.',
    15: "You can't invite this user.",
    16: 'Only the owner can invite to this private group.'
};

/** The text of a groups.result code (0 is no failure, so it has none). */
export const getGroupResultText = (code: number): string =>
    localizeWithFallback(`groups.result.${code}`, GROUP_RESULT_FALLBACKS[code] ?? GROUP_RESULT_FALLBACKS[8]);

/** The text of an invite answer (2326): success for 0, else groups.invite_friends.result.N. */
export const getInviteFriendsResultText = (code: number): string => {
    if (code === 0) return localizeWithFallback('groups.invite_friends.success', 'Group invitation sent');

    return localizeWithFallback(`groups.invite_friends.result.${code}`, INVITE_RESULT_FALLBACKS[code] ?? INVITE_RESULT_FALLBACKS[8]);
};

/** Who sent an invitation, as AIR's GroupRowView words it: WIRED for inviter 0, "a Habbo" without a name, else the name. */
export const getInvitationInviterText = (inviterId: number, inviterName: string): string => {
    if (inviterId === 0) return localizeWithFallback('groups.invitation.by_wired', 'Invited by WIRED');

    if (!inviterName) return localizeWithFallback('groups.invitation.by_user_unavailable', 'Invited by a Habbo');

    return localizeWithFallback('groups.invitation.by_user.tooltip', `Invited by ${inviterName}`, ['name'], [inviterName]);
};

/** groups.settings.mode.N: who may invite the player. */
export const getInvitationSettingsModeText = (mode: number): string => {
    switch (mode) {
        case 1:
            return localizeWithFallback('groups.settings.mode.1', 'Users in my relationship status');
        case 2:
            return localizeWithFallback('groups.settings.mode.2', 'Nobody');
        default:
            return localizeWithFallback('groups.settings.mode.0', 'My friends');
    }
};

export const GroupInvitationText = {
    title: () => localizeWithFallback('groups.invitation.title', 'Group invitation'),
    question: () => localizeWithFallback('groups.invitation.question', 'Do you want to join this group?'),
    accept: () => localizeWithFallback('groups.invitation.accept', 'Accept'),
    reject: () => localizeWithFallback('groups.invitation.reject', 'Reject'),
    later: () => localizeWithFallback('groups.invitation.later', 'Decide later'),
    suppress: () => localizeWithFallback('groups.invitation.suppress.session', "Don't show again this session"),
    suppressRoom: () => localizeWithFallback('groups.invitation.suppress.scope.room', 'In this room'),
    suppressAll: () => localizeWithFallback('groups.invitation.suppress.scope.all', 'In every room'),
    notification: () => localizeWithFallback('groups.invitation.notification', 'You received a new group invitation'),
    listTitle: () => localizeWithFallback('groups.list.3', 'Group invitations'),
    listDescription: () => localizeWithFallback('groups.list.description.3', 'Your invitations stay here until you accept or reject them'),
    listEmpty: () => localizeWithFallback('octane.groups.invitations.empty', 'You have no pending group invitations.'),
    invitedRole: () => localizeWithFallback('groups.role.invited', 'Invited'),
    rejectAll: () => localizeWithFallback('groups.invitation.reject_all', 'Reject all'),
    rejectAllTitle: () => localizeWithFallback('groups.invitation.reject_all.title', 'Reject all group invitations?'),
    rejectAllConfirm: () =>
        localizeWithFallback(
            'groups.invitation.reject_all.confirm',
            'Are you sure you want to reject all your pending group invitations? This also applies to invitations on other pages and outside your current search.'
        ),
    rejectAllDone: () => localizeWithFallback('groups.invitation.reject_all.done', 'All pending group invitations were rejected'),
    since: (date: string) => localizeWithFallback('groups.invitation.since', `Invited on ${date}`, ['date'], [date]),
    cancel: () => localizeWithFallback('groups.invitation.cancel', 'Cancel invitation'),
    membersInvited: () => localizeWithFallback('group.members.search.invited', 'Show all invited users'),
    settingsTitle: () => localizeWithFallback('groups.settings.title', 'Settings'),
    settingsAllow: () => localizeWithFallback('groups.settings.allow', 'Allow group invitations from:'),
    settingsException: () =>
        localizeWithFallback('groups.settings.exception', '* You can always be invited to the group whose room you are visiting, or by WIRED in the room.'),
    inviteFriendsTitle: () => localizeWithFallback('groups.invite_friends.title', 'Invite friends'),
    inviteFriendsSearch: () => localizeWithFallback('groups.invite_friends.search', 'Search friends...'),
    inviteFriendsEmpty: () => localizeWithFallback('groups.invite_friends.empty', 'No friends found for your search.'),
    inviteFriendsPage: (page: number, pages: number) =>
        localizeWithFallback('groups.invite_friends.page', `Page ${page} of ${pages}`, ['page', 'pages'], [page.toString(), pages.toString()]),
    invite: () => localizeWithFallback('groups.invite_friends.invite', 'Invite'),
    sending: () => localizeWithFallback('groups.invite_friends.sending', 'Sending...'),
    sent: () => localizeWithFallback('groups.invite_friends.sent', 'Invited'),
    inviteToGroup: () => localizeWithFallback('infostand.button.invite_to_group', 'Invite to group'),
    memberCount: (count: number) => localizeWithFallback('group.membercount', `${count} members`, ['totalMembers'], [count.toString()])
};
