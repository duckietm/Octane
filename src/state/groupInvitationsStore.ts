import { onSessionReset } from '../api/octane/session/SessionLifecycle';
import { createOctaneStore } from './createOctaneStore';

/**
 * AIR's GroupsController invitation state: the pending count the server pushes (1937, 1022, 2354), the invitations the
 * player was pushed (every 1022 add; groupsOverviewStore lists them all), the queue of popups, the actions in flight and the
 * session's popup suppression, plus the invitation setting and the invite states of the invite windows.
 * Packets are read by `useGroupInvitationEvents` and sent by `useGroupInvitationActions`; this file only keeps state.
 */

/** One pending invitation: the group summary of the packets and who sent it, from where. */
export interface GroupInvitation {
    invitationId: number;
    groupId: number;
    name: string;
    description: string;
    badgeCode: string;
    memberCount: number;
    /** 0 = WIRED. */
    inviterId: number;
    /** '' = the inviter is not shown. */
    inviterName: string;
    /** The room the invitation was made in; 0 = not from a room. Only known for an invitation pushed by 1022. */
    roomId: number;
}

/** An invite of a friend: 0 none, 1 sending, 2 sent (AIR GroupInviteFriendsView). */
export const FriendInviteState = {
    NONE: 0,
    SENDING: 1,
    SENT: 2
} as const;

export type FriendInviteStateValue = (typeof FriendInviteState)[keyof typeof FriendInviteState];

/** What the client does with a pushed invitation. */
export type InvitationAddedOutcome = 'popup' | 'notification' | 'ignored';

export interface GroupInvitationsState {
    pendingCount: number;
    /** The pending invitations pushed this session (1022), newest first; the overview lists them all (list 3). */
    invitations: GroupInvitation[];
    /** Invitation ids waiting for a popup; the first one is on screen. */
    popupQueue: number[];
    /** groups.result code shown inside the popup for its invitation, 0 = none. */
    popupError: number;
    /** Invitations with an accept / reject in flight. */
    pendingActionIds: number[];
    rejectAllPending: boolean;
    /** Ids already removed this session (AIR removes each once). */
    removedIds: number[];
    suppressAll: boolean;
    suppressedRoomIds: number[];

    isSettingsOpen: boolean;
    /** The saved setting, or null until the server answered 3946. */
    settingsMode: number | null;
    settingsRequested: boolean;
    settingsPending: boolean;
    /** groups.result code of the last failed save, 0 = none. */
    settingsError: number;

    /** The group whose invite-friends window is open, 0 when closed. */
    inviteFriendsGroupId: number;
    /** Name and badge of that group, for the window's head. */
    inviteFriendsGroupName: string;
    inviteFriendsGroupBadge: string;
    /** The group a `groups/invite-friends/<id>` link waits group details for, 0 when none. */
    inviteFriendsAwaitGroupId: number;
    /** Key `${groupId}:${userId}`. */
    friendInviteStates: Record<string, FriendInviteStateValue>;
    /** Private groups where only the owner invites, and this player is not the owner (from the group details). */
    ownerOnlyGroupIds: number[];
    /** Room users with an invite (1451) in flight. */
    roomInvitePendingUserIds: number[];

    setPendingCount: (count: number) => void;
    /** A 1022 add: queues a popup unless the room or everything is suppressed or it came from no room. */
    invitationAdded: (invitation: GroupInvitation, pendingCount: number) => InvitationAddedOutcome;
    /** A 1022 remove, or an accepted / rejected / cancelled invitation: gone from the list, the queue and the popup. */
    invitationRemoved: (invitationId: number) => void;
    /** The popup's "later": the invitation stays pending, the next queued one shows. */
    dismissPopup: (suppress: 'none' | 'room' | 'all') => void;
    /** The popup's "don't show again this session" on accept / reject: later popups of the room or all are not queued. */
    suppressPopups: (scope: 'room' | 'all', roomId: number) => void;
    /** Marks an action in flight; false when one is already running for the id or a reject-all is. */
    beginAction: (invitationId: number) => boolean;
    /** The answer to an accept / reject (2354 action 0 / 1). */
    actionAnswered: (invitationId: number, stillExists: boolean, resultCode: number, pendingCount: number | null) => 'popup' | 'bubble' | 'none';
    beginRejectAll: () => boolean;
    /** The answer to a reject all (2354 action 3). */
    rejectAllAnswered: (resultCode: number, pendingCount: number | null) => void;
    /** Fresh data of a group (memberCount after an accept that failed, ...). */
    updateGroup: (groupId: number, memberCount: number, name: string, badgeCode: string) => void;

    openSettings: () => void;
    closeSettings: () => void;
    /** Marks the first settings request; false when it was already sent. */
    beginSettingsRequest: () => boolean;
    beginSettingsSave: () => boolean;
    settingsReceived: (resultCode: number, mode: number) => void;

    openInviteFriends: (groupId: number, name?: string, badgeCode?: string) => void;
    closeInviteFriends: () => void;
    awaitInviteFriends: (groupId: number) => void;
    /** Group details arrived: true when the link waited for this group (the caller then opens or refuses). */
    claimInviteFriendsAwait: (groupId: number) => boolean;
    /** Group details say whether this player may not invite there. */
    setOwnerOnlyInvitations: (groupId: number, ownerOnly: boolean) => void;
    /** Marks a friend invite sending; false unless it was in state none. */
    beginFriendInvite: (groupId: number, userId: number) => boolean;
    /** Marks a room user invite in flight; false when one already is. */
    beginRoomInvite: (userId: number) => boolean;
    /** The answer to an invite (2326): 0 or 12 = sent, else back to none. */
    inviteAnswered: (groupId: number, userId: number, resultCode: number) => void;

    reset: () => void;
}

export const friendInviteKey = (groupId: number, userId: number): string => `${groupId}:${userId}`;

type DataKeys = { [K in keyof GroupInvitationsState]: GroupInvitationsState[K] extends (...args: never[]) => unknown ? never : K }[keyof GroupInvitationsState];

const initialData = (): Pick<GroupInvitationsState, DataKeys> => ({
    pendingCount: 0,
    invitations: [],
    popupQueue: [],
    popupError: 0,
    pendingActionIds: [],
    rejectAllPending: false,
    removedIds: [],
    suppressAll: false,
    suppressedRoomIds: [],
    isSettingsOpen: false,
    settingsMode: null,
    settingsRequested: false,
    settingsPending: false,
    settingsError: 0,
    inviteFriendsGroupId: 0,
    inviteFriendsGroupName: '',
    inviteFriendsGroupBadge: '',
    inviteFriendsAwaitGroupId: 0,
    friendInviteStates: {},
    ownerOnlyGroupIds: [],
    roomInvitePendingUserIds: []
});

const without = (values: number[], value: number): number[] => (values.includes(value) ? values.filter((entry) => entry !== value) : values);

export const useGroupInvitationsStore = createOctaneStore<GroupInvitationsState>()((set, get) => ({
    ...initialData(),

    setPendingCount: (count) => set((state) => (state.pendingCount === count ? state : { pendingCount: Math.max(0, count) })),

    invitationAdded: (invitation, pendingCount) => {
        const state = get();
        const known = state.invitations.some((entry) => entry.invitationId === invitation.invitationId);
        const invitations = known
            ? state.invitations.map((entry) => (entry.invitationId === invitation.invitationId ? invitation : entry))
            : [invitation, ...state.invitations];

        set({ pendingCount: Math.max(0, pendingCount), invitations });

        if (state.removedIds.includes(invitation.invitationId) || state.popupQueue.includes(invitation.invitationId)) return 'ignored';

        if (invitation.roomId === 0 || state.suppressAll || state.suppressedRoomIds.includes(invitation.roomId)) return 'notification';

        set({ popupQueue: [...state.popupQueue, invitation.invitationId], popupError: state.popupQueue.length ? state.popupError : 0 });

        return 'popup';
    },

    invitationRemoved: (invitationId) =>
        set((state) => {
            const wasShown = state.popupQueue[0] === invitationId;

            return {
                invitations: state.invitations.filter((entry) => entry.invitationId !== invitationId),
                popupQueue: without(state.popupQueue, invitationId),
                popupError: wasShown ? 0 : state.popupError,
                pendingActionIds: without(state.pendingActionIds, invitationId),
                removedIds: state.removedIds.includes(invitationId) ? state.removedIds : [...state.removedIds, invitationId]
            };
        }),

    dismissPopup: (suppress) =>
        set((state) => {
            const shownId = state.popupQueue[0];

            if (shownId === undefined) return state;

            const roomId = state.invitations.find((entry) => entry.invitationId === shownId)?.roomId ?? 0;
            const suppressedRoomIds =
                suppress === 'room' && roomId > 0 && !state.suppressedRoomIds.includes(roomId) ? [...state.suppressedRoomIds, roomId] : state.suppressedRoomIds;
            const suppressAll = state.suppressAll || suppress === 'all';
            let popupQueue = state.popupQueue.slice(1);

            // Suppressing hides the rest of the queue that it covers too.
            if (suppressAll) popupQueue = [];
            else if (suppress === 'room' && roomId > 0)
                popupQueue = popupQueue.filter((id) => state.invitations.find((entry) => entry.invitationId === id)?.roomId !== roomId);

            return { popupQueue, popupError: 0, suppressAll, suppressedRoomIds };
        }),

    suppressPopups: (scope, roomId) =>
        set((state) => {
            if (scope === 'all') return { suppressAll: true, popupQueue: state.popupQueue.slice(0, 1) };

            if (roomId <= 0 || state.suppressedRoomIds.includes(roomId)) return state;

            const [shown, ...rest] = state.popupQueue;
            const kept = rest.filter((id) => state.invitations.find((entry) => entry.invitationId === id)?.roomId !== roomId);

            return { suppressedRoomIds: [...state.suppressedRoomIds, roomId], popupQueue: shown === undefined ? [] : [shown, ...kept] };
        }),

    beginAction: (invitationId) => {
        const state = get();

        if (state.rejectAllPending || state.pendingActionIds.includes(invitationId)) return false;

        set({ pendingActionIds: [...state.pendingActionIds, invitationId], popupError: state.popupQueue[0] === invitationId ? 0 : state.popupError });

        return true;
    },

    actionAnswered: (invitationId, stillExists, resultCode, pendingCount) => {
        const state = get();
        const isShown = state.popupQueue[0] === invitationId;

        set({
            pendingActionIds: without(state.pendingActionIds, invitationId),
            pendingCount: pendingCount === null ? state.pendingCount : Math.max(0, pendingCount)
        });

        if (!stillExists) get().invitationRemoved(invitationId);

        if (resultCode === 0) return 'none';

        if (isShown && stillExists) {
            set({ popupError: resultCode });

            return 'popup';
        }

        return 'bubble';
    },

    beginRejectAll: () => {
        const state = get();

        if (state.rejectAllPending || state.pendingCount <= 0) return false;

        set({ rejectAllPending: true });

        return true;
    },

    rejectAllAnswered: (resultCode, pendingCount) =>
        set((state) => {
            const count = pendingCount === null ? state.pendingCount : Math.max(0, pendingCount);

            if (resultCode !== 0) return { rejectAllPending: false, pendingCount: count };

            const removedIds = [...state.removedIds, ...state.invitations.map((entry) => entry.invitationId).filter((id) => !state.removedIds.includes(id))];

            return { rejectAllPending: false, pendingCount: count, invitations: [], popupQueue: [], popupError: 0, pendingActionIds: [], removedIds };
        }),

    updateGroup: (groupId, memberCount, name, badgeCode) =>
        set((state) => ({
            invitations: state.invitations.map((entry) => (entry.groupId === groupId ? { ...entry, memberCount, name, badgeCode } : entry))
        })),

    openSettings: () => set({ isSettingsOpen: true, settingsError: 0 }),

    closeSettings: () => set({ isSettingsOpen: false }),

    beginSettingsRequest: () => {
        if (get().settingsRequested) return false;

        set({ settingsRequested: true });

        return true;
    },

    beginSettingsSave: () => {
        const state = get();

        if (state.settingsPending || state.settingsMode === null) return false;

        set({ settingsPending: true, settingsError: 0 });

        return true;
    },

    settingsReceived: (resultCode, mode) => set({ settingsPending: false, settingsMode: mode, settingsError: resultCode }),

    openInviteFriends: (groupId, name = '', badgeCode = '') =>
        set((state) => {
            // Reopening the window for a group forgets its "sent" marks (AIR).
            const prefix = `${groupId}:`;
            const friendInviteStates = Object.fromEntries(
                Object.entries(state.friendInviteStates).filter(([key, value]) => !key.startsWith(prefix) || value === FriendInviteState.SENDING)
            );

            return {
                inviteFriendsGroupId: groupId,
                inviteFriendsGroupName: name,
                inviteFriendsGroupBadge: badgeCode,
                inviteFriendsAwaitGroupId: 0,
                friendInviteStates
            };
        }),

    closeInviteFriends: () => set({ inviteFriendsGroupId: 0 }),

    awaitInviteFriends: (groupId) => set({ inviteFriendsAwaitGroupId: groupId }),

    claimInviteFriendsAwait: (groupId) => {
        if (groupId <= 0 || get().inviteFriendsAwaitGroupId !== groupId) return false;

        set({ inviteFriendsAwaitGroupId: 0 });

        return true;
    },

    beginFriendInvite: (groupId, userId) => {
        const key = friendInviteKey(groupId, userId);
        const state = get();

        if ((state.friendInviteStates[key] ?? FriendInviteState.NONE) !== FriendInviteState.NONE) return false;

        set({ friendInviteStates: { ...state.friendInviteStates, [key]: FriendInviteState.SENDING } });

        return true;
    },

    beginRoomInvite: (userId) => {
        const state = get();

        if (state.roomInvitePendingUserIds.includes(userId)) return false;

        set({ roomInvitePendingUserIds: [...state.roomInvitePendingUserIds, userId] });

        return true;
    },

    inviteAnswered: (groupId, userId, resultCode) =>
        set((state) => {
            const key = friendInviteKey(groupId, userId);
            const sent = resultCode === 0 || resultCode === 12;
            const friendInviteStates =
                key in state.friendInviteStates
                    ? { ...state.friendInviteStates, [key]: sent ? FriendInviteState.SENT : FriendInviteState.NONE }
                    : state.friendInviteStates;

            return { friendInviteStates, roomInvitePendingUserIds: without(state.roomInvitePendingUserIds, userId) };
        }),

    setOwnerOnlyInvitations: (groupId, ownerOnly) =>
        set((state) => {
            if (state.ownerOnlyGroupIds.includes(groupId) === ownerOnly) return state;

            return { ownerOnlyGroupIds: ownerOnly ? [...state.ownerOnlyGroupIds, groupId] : without(state.ownerOnlyGroupIds, groupId) };
        }),

    reset: () => set(initialData())
}));

/** The invitation on the popup, or null. */
export const selectPopupInvitation = (state: GroupInvitationsState): GroupInvitation | null => {
    const shownId = state.popupQueue[0];

    if (shownId === undefined) return null;

    return state.invitations.find((entry) => entry.invitationId === shownId) ?? null;
};

// AIR resets every invitation state when the player signs in again.
onSessionReset(() => useGroupInvitationsStore.getState().reset());
