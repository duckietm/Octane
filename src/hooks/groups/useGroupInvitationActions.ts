import {
    CancelGroupInvitationComposer,
    GetGroupInvitationSettingsComposer,
    GroupInformationComposer,
    GroupInvitationAnswer,
    InviteFriendToGroupComposer,
    InviteRoomUserToGroupComposer,
    RejectAllGroupInvitationsComposer,
    RespondGroupInvitationComposer,
    SaveGroupInvitationSettingsComposer
} from '@octane/renderer';
import { SendMessageComposer } from '../../api';
import { useGroupInvitationsStore } from '../../state/groupInvitationsStore';
import { openGroupsOverview } from './useGroupsOverviewActions';

/*
 * The imperative half of AIR's GroupsController invitations: every packet the player sends, each behind the guard AIR
 * keeps (one action per invitation, reject-all exclusive, one settings request in flight, a friend invite only from
 * "none", one room invite per user). State changes go through the store's own actions.
 */

const store = () => useGroupInvitationsStore.getState();

/** Accepts or rejects one invitation (187). */
export const respondGroupInvitation = (invitationId: number, accept: boolean): boolean => {
    if (!store().beginAction(invitationId)) return false;

    SendMessageComposer(new RespondGroupInvitationComposer(invitationId, accept ? GroupInvitationAnswer.ACCEPT : GroupInvitationAnswer.REJECT));

    return true;
};

/** Rejects every pending invitation (757), after the caller's confirm. */
export const rejectAllGroupInvitations = (): boolean => {
    if (!store().beginRejectAll()) return false;

    SendMessageComposer(new RejectAllGroupInvitationsComposer());

    return true;
};

/** `groups/invites`: the groups overview on its invitations list (list 3). */
export const openGroupInvitationList = (): void => openGroupsOverview(true);

/** Opens the settings window; its first opening asks the saved setting once (9500). */
export const openGroupInvitationSettings = (): void => {
    store().openSettings();

    if (store().beginSettingsRequest()) SendMessageComposer(new GetGroupInvitationSettingsComposer());
};

/** Saves who may invite the player (9499); one save in flight. */
export const saveGroupInvitationSettings = (mode: number): boolean => {
    if (!store().beginSettingsSave()) return false;

    SendMessageComposer(new SaveGroupInvitationSettingsComposer(mode));

    return true;
};

/** A group manager cancels an invitation from the members window (2411). */
export const cancelGroupInvitation = (groupId: number, invitationId: number): boolean => {
    if (!store().beginAction(invitationId)) return false;

    SendMessageComposer(new CancelGroupInvitationComposer(groupId, invitationId));

    return true;
};

/** `groups/invite-friends/<id>`: asks the group details (without opening them) and opens the window on the reply for an owner or admin. */
export const requestInviteFriends = (groupId: number): void => {
    if (groupId <= 0) return;

    store().awaitInviteFriends(groupId);
    SendMessageComposer(new GroupInformationComposer(groupId, false));
};

/** Invites a friend to a group (2711). */
export const inviteFriendToGroup = (groupId: number, userId: number): boolean => {
    if (!store().beginFriendInvite(groupId, userId)) return false;

    SendMessageComposer(new InviteFriendToGroupComposer(groupId, userId));

    return true;
};

/** Invites a user of the current room to the room's group (1451). */
export const inviteRoomUserToGroup = (userId: number): boolean => {
    if (userId <= 0 || !store().beginRoomInvite(userId)) return false;

    SendMessageComposer(new InviteRoomUserToGroupComposer(userId));

    return true;
};

const ACTIONS = {
    respondGroupInvitation,
    rejectAllGroupInvitations,
    openGroupInvitationList,
    openGroupInvitationSettings,
    saveGroupInvitationSettings,
    cancelGroupInvitation,
    requestInviteFriends,
    inviteFriendToGroup,
    inviteRoomUserToGroup
};

/** The invitation actions, for views; they are module functions, so the object never changes. */
export const useGroupInvitationActions = () => ACTIONS;
