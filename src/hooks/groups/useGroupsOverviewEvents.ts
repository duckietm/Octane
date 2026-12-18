import {
    GetSessionDataManager,
    GroupDetailsChangedMessageEvent,
    GroupListResultEvent,
    GroupMemberUpdateEvent,
    GuildMembershipsMessageEvent,
    HabboGroupDeactivatedMessageEvent
} from '@octane/renderer';
import { GroupsOverviewList, useGroupsOverviewStore } from '../../state/groupsOverviewStore';
import { useMessageEvent } from '../events';
import { sendGroupListRequests } from './useGroupsOverviewActions';

const overview = () => useGroupsOverviewStore.getState();

const refresh = (): void => sendGroupListRequests(overview().refreshVisiblePage());

/**
 * Reads the overview's list replies (9501) and the packets after which AIR asks the page on screen again: the player's
 * memberships (420, lists 0..2 only), the player's own membership changing (265), a group's details changing (1459) and
 * a group deactivated (3129). The invitation packets (1022, 2354) are read by useGroupInvitationEvents. Mounted once,
 * by GroupsOverviewView.
 */
export const useGroupsOverviewEvents = () => {
    useMessageEvent<GroupListResultEvent>(GroupListResultEvent, (event) => {
        const parser = event.getParser();

        sendGroupListRequests(
            overview().listResult({
                requestId: parser.requestId,
                resultCode: parser.resultCode,
                listType: parser.listType,
                chunkIndex: parser.chunkIndex,
                chunkSize: parser.chunkSize,
                query: parser.query,
                totalResults: parser.totalResults,
                entries: parser.entries
            })
        );
    });

    useMessageEvent<GuildMembershipsMessageEvent>(GuildMembershipsMessageEvent, () => {
        if (overview().listType <= GroupsOverviewList.ADMINISTRATED) refresh();
    });

    useMessageEvent<GroupMemberUpdateEvent>(GroupMemberUpdateEvent, (event) => {
        if (event.getParser().member?.id === GetSessionDataManager().userId) refresh();
    });

    useMessageEvent<GroupDetailsChangedMessageEvent>(GroupDetailsChangedMessageEvent, refresh);

    useMessageEvent<HabboGroupDeactivatedMessageEvent>(HabboGroupDeactivatedMessageEvent, refresh);
};
