/**
 * Whether the group windows offer to invite: the group's owner and admins, unless it is a private group whose settings
 * leave that to the owner (the server says so to everyone but the owner and staff).
 */
export const canInviteToGroup = (group: { isOwner: boolean; isAdmin: boolean; ownerOnlyInvitations?: boolean }): boolean =>
    (group.isOwner || group.isAdmin) && !group.ownerOnlyInvitations;
