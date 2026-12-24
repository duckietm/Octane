import {
    GroupInformationEvent,
    GroupInvitationAction,
    GroupInvitationActionResultEvent,
    GroupInvitationChangedEvent,
    GroupInvitationCountEvent,
    GroupInvitationSentEvent,
    GroupInvitationSettingsEvent,
    type GroupListEntryData,
    type GroupSummaryData
} from '@octane/renderer';
import { canInviteToGroup, GroupInvitationText, getGroupResultText, getInviteFriendsResultText, NotificationBubbleType } from '../../api';
import { type GroupInvitation, useGroupInvitationsStore } from '../../state/groupInvitationsStore';
import { useGroupsOverviewStore } from '../../state/groupsOverviewStore';
import { useMessageEvent } from '../events';
import { useNotificationActions } from '../notification';
import { sendGroupListRequests } from './useGroupsOverviewActions';

const INVITES_LINK = 'groups/invites';
/** groups.result.3: no permission. */
const RESULT_NO_PERMISSION = 3;

export const toGroupInvitation = (invitationId: number, group: GroupSummaryData, inviterId: number, inviterName: string, roomId: number): GroupInvitation => ({
    invitationId,
    groupId: group.groupId,
    name: group.name,
    description: group.description,
    badgeCode: group.badgeCode,
    memberCount: group.memberCount,
    inviterId,
    inviterName,
    roomId
});

/** A pushed invitation as a row of the overview's invitations list (AIR GroupListEntry.fromInvitation). */
export const toInvitationListEntry = (invitationId: number, group: GroupSummaryData, inviterId: number, inviterName: string): GroupListEntryData => ({
    ...group,
    invitationId,
    inviterId,
    inviterName,
    trendingScore: 0,
    creationDate: ''
});

const overview = () => useGroupsOverviewStore.getState();

/** Takes an invitation off the overview, once per invitation per session (AIR removes each id once). */
const removeFromOverview = (invitationId: number, wasRemoved: boolean): void => {
    if (wasRemoved) return;

    sendGroupListRequests(overview().invitationRemoved(invitationId, useGroupInvitationsStore.getState().pendingCount));
};

/**
 * Reads every invitation packet into the invitation store and tells the player what happened (AIR GroupsController):
 * 1937 / 1022 / 2354 / 3946 / 2326, and the group details a `groups/invite-friends/<id>` link waits for. The
 * invitations that come and go and the fresh group summaries also fix the overview's page (groupsOverviewStore).
 * Mounted once, by GroupInvitationsView.
 */
export const useGroupInvitationEvents = () => {
    const { showSingleBubble = null } = useNotificationActions();
    const bubble = (text: string, link: string | null = INVITES_LINK) => showSingleBubble?.(text, NotificationBubbleType.INFO, null, link);

    useMessageEvent<GroupInvitationCountEvent>(GroupInvitationCountEvent, (event) => {
        useGroupInvitationsStore.getState().setPendingCount(event.getParser().pendingCount);
    });

    useMessageEvent<GroupInvitationChangedEvent>(GroupInvitationChangedEvent, (event) => {
        const parser = event.getParser();
        const store = useGroupInvitationsStore.getState();

        if (!parser.added || !parser.group) {
            const wasRemoved = store.removedIds.includes(parser.invitationId);

            store.setPendingCount(parser.pendingCount);
            store.invitationRemoved(parser.invitationId);
            removeFromOverview(parser.invitationId, wasRemoved);

            return;
        }

        const outcome = store.invitationAdded(
            toGroupInvitation(parser.invitationId, parser.group, parser.inviterId, parser.inviterName, parser.roomId),
            parser.pendingCount
        );

        if (outcome === 'ignored') return;

        sendGroupListRequests(overview().invitationAdded(toInvitationListEntry(parser.invitationId, parser.group, parser.inviterId, parser.inviterName)));

        if (outcome === 'notification') bubble(GroupInvitationText.notification());
    });

    useMessageEvent<GroupInvitationActionResultEvent>(GroupInvitationActionResultEvent, (event) => {
        const parser = event.getParser();
        const store = useGroupInvitationsStore.getState();

        if (parser.action === GroupInvitationAction.REJECT_ALL) {
            store.rejectAllAnswered(parser.resultCode, parser.pendingCount);

            if (parser.resultCode !== 0) {
                bubble(getGroupResultText(parser.resultCode));

                return;
            }

            bubble(GroupInvitationText.rejectAllDone(), null);

            // AIR reloads the invitations list from its first page.
            sendGroupListRequests(overview().rejectAllDone());

            return;
        }

        if (parser.group) {
            store.updateGroup(parser.group.groupId, parser.group.memberCount, parser.group.name, parser.group.badgeCode);
            overview().updateGroup(parser.group);
        }

        // A manager's cancel: the members window refreshes itself on this packet; the invitation was not the player's.
        if (parser.action === GroupInvitationAction.CANCEL) {
            store.actionAnswered(parser.invitationId, true, 0, parser.pendingCount);

            if (parser.resultCode !== 0) bubble(getGroupResultText(parser.resultCode), null);

            return;
        }

        const wasRemoved = store.removedIds.includes(parser.invitationId);
        const shown = store.actionAnswered(parser.invitationId, parser.invitationStillExists, parser.resultCode, parser.pendingCount);

        if (!parser.invitationStillExists) removeFromOverview(parser.invitationId, wasRemoved);

        if (shown === 'bubble') bubble(getGroupResultText(parser.resultCode));
    });

    useMessageEvent<GroupInvitationSettingsEvent>(GroupInvitationSettingsEvent, (event) => {
        const parser = event.getParser();

        useGroupInvitationsStore.getState().settingsReceived(parser.resultCode, parser.mode);
    });

    useMessageEvent<GroupInvitationSentEvent>(GroupInvitationSentEvent, (event) => {
        const parser = event.getParser();

        useGroupInvitationsStore.getState().inviteAnswered(parser.groupId, parser.userId, parser.resultCode);
        bubble(getInviteFriendsResultText(parser.resultCode), null);
    });

    useMessageEvent<GroupInformationEvent>(GroupInformationEvent, (event) => {
        const parser = event.getParser();
        const store = useGroupInvitationsStore.getState();

        store.setOwnerOnlyInvitations(parser.id, !!parser.ownerOnlyInvitations);

        if (!store.claimInviteFriendsAwait(parser.id)) return;

        if (canInviteToGroup(parser)) {
            store.openInviteFriends(parser.id, parser.title, parser.badge);

            return;
        }

        bubble(getGroupResultText(RESULT_NO_PERMISSION), null);
    });
};
