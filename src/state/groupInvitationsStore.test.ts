import { beforeEach, describe, expect, it } from 'vitest';
import { resetSession } from '../api/octane/session/SessionLifecycle';
import { FriendInviteState, type GroupInvitation, selectPopupInvitation, useGroupInvitationsStore } from './groupInvitationsStore';

const invitation = (invitationId: number, roomId = 55, overrides: Partial<GroupInvitation> = {}): GroupInvitation => ({
    invitationId,
    groupId: invitationId * 10,
    name: `Group ${invitationId}`,
    description: '',
    badgeCode: 'b01',
    memberCount: 3,
    inviterId: 0,
    inviterName: '',
    roomId,
    ...overrides
});

const store = () => useGroupInvitationsStore.getState();

describe('groupInvitationsStore', () => {
    beforeEach(() => store().reset());

    it('queues a popup for an invitation made in a room and a bubble for one from no room', () => {
        expect(store().invitationAdded(invitation(1), 1)).toBe('popup');
        expect(store().invitationAdded(invitation(2, 0), 2)).toBe('notification');
        expect(store().pendingCount).toBe(2);
        expect(store().popupQueue).toEqual([1]);
        expect(store().invitations.map((entry) => entry.invitationId)).toEqual([2, 1]);
        expect(selectPopupInvitation(store())?.invitationId).toBe(1);
    });

    it('does not queue the same invitation twice and ignores an id removed this session', () => {
        store().invitationAdded(invitation(1), 1);

        expect(store().invitationAdded(invitation(1), 1)).toBe('ignored');

        store().invitationRemoved(1);

        expect(store().invitationAdded(invitation(1), 1)).toBe('ignored');
        expect(store().popupQueue).toEqual([]);
    });

    it('shows the next popup on "later" and keeps the invitation pending', () => {
        store().invitationAdded(invitation(1), 1);
        store().invitationAdded(invitation(2), 2);
        store().dismissPopup('none');

        expect(store().popupQueue).toEqual([2]);
        expect(store().invitations).toHaveLength(2);
    });

    it('suppresses later popups of the room, or everywhere', () => {
        store().invitationAdded(invitation(1, 55), 1);
        store().invitationAdded(invitation(2, 55), 2);
        store().invitationAdded(invitation(3, 66), 3);
        store().dismissPopup('room');

        expect(store().popupQueue).toEqual([3]);
        expect(store().invitationAdded(invitation(4, 55), 4)).toBe('notification');

        store().dismissPopup('all');

        expect(store().invitationAdded(invitation(5, 77), 5)).toBe('notification');
        expect(store().popupQueue).toEqual([]);
    });

    it('keeps one action per invitation and none while a reject all is in flight', () => {
        store().invitationAdded(invitation(1), 1);

        expect(store().beginAction(1)).toBe(true);
        expect(store().beginAction(1)).toBe(false);

        expect(store().actionAnswered(1, false, 0, 0)).toBe('none');
        expect(store().invitations).toEqual([]);
        expect(store().pendingActionIds).toEqual([]);
        expect(store().pendingCount).toBe(0);

        store().setPendingCount(2);

        expect(store().beginRejectAll()).toBe(true);
        expect(store().beginAction(9)).toBe(false);
    });

    it('shows a failed answer in the popup when the invitation stays, else as a bubble', () => {
        store().invitationAdded(invitation(1), 1);
        store().beginAction(1);

        expect(store().actionAnswered(1, true, 4, null)).toBe('popup');
        expect(store().popupError).toBe(4);
        expect(store().pendingCount).toBe(1);

        store().beginAction(1);

        expect(store().actionAnswered(1, false, 1, 0)).toBe('bubble');
        expect(store().popupQueue).toEqual([]);
    });

    it('clears everything on a successful reject all and keeps it on a failure', () => {
        store().invitationAdded(invitation(1), 2);
        store().invitationAdded(invitation(2), 2);
        store().beginRejectAll();
        store().rejectAllAnswered(8, null);

        expect(store().invitations).toHaveLength(2);
        expect(store().rejectAllPending).toBe(false);

        store().beginRejectAll();
        store().rejectAllAnswered(0, 0);

        expect(store().invitations).toEqual([]);
        expect(store().popupQueue).toEqual([]);
        expect(store().pendingCount).toBe(0);
        expect(store().beginRejectAll()).toBe(false);
    });

    it('asks the setting once and saves one at a time', () => {
        expect(store().beginSettingsRequest()).toBe(true);
        expect(store().beginSettingsRequest()).toBe(false);
        expect(store().beginSettingsSave()).toBe(false);

        store().settingsReceived(0, 1);

        expect(store().beginSettingsSave()).toBe(true);
        expect(store().beginSettingsSave()).toBe(false);

        store().settingsReceived(8, 1);

        expect(store()).toMatchObject({ settingsMode: 1, settingsError: 8, settingsPending: false });
    });

    it('tracks friend invites: sending, sent on 0 or 12, back to none on a failure, forgotten on reopening', () => {
        store().openInviteFriends(7, 'Builders');

        expect(store().beginFriendInvite(7, 44)).toBe(true);
        expect(store().beginFriendInvite(7, 44)).toBe(false);

        store().inviteAnswered(7, 44, 12);

        expect(store().friendInviteStates['7:44']).toBe(FriendInviteState.SENT);

        store().beginFriendInvite(7, 45);
        store().inviteAnswered(7, 45, 11);

        expect(store().friendInviteStates['7:45']).toBe(FriendInviteState.NONE);

        store().openInviteFriends(7);

        expect(store().friendInviteStates['7:44']).toBeUndefined();
    });

    it('keeps one room invite per user and answers the link only for the group it waits for', () => {
        expect(store().beginRoomInvite(44)).toBe(true);
        expect(store().beginRoomInvite(44)).toBe(false);

        store().inviteAnswered(7, 44, 0);

        expect(store().beginRoomInvite(44)).toBe(true);

        store().awaitInviteFriends(7);

        expect(store().claimInviteFriendsAwait(8)).toBe(false);
        expect(store().claimInviteFriendsAwait(7)).toBe(true);
        expect(store().claimInviteFriendsAwait(7)).toBe(false);
    });

    it('forgets everything when the session ends', () => {
        store().invitationAdded(invitation(1), 1);
        store().dismissPopup('all');
        resetSession('ended');

        expect(store()).toMatchObject({ pendingCount: 0, invitations: [], suppressAll: false, removedIds: [] });
    });
});
