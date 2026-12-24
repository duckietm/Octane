import type { GroupBadgePart } from './GroupBadgePart';

export interface IGroupData {
    groupId: number;
    groupName: string;
    groupDescription: string;
    groupHomeroomId: number;
    groupState: number;
    groupCanMembersDecorate: boolean;
    groupHasForum: boolean;
    /** The admins may invite too while the group is private. */
    groupAllowPrivateInvitations?: boolean;
    groupMembersCount?: number;
    groupColors: number[];
    groupBadgeParts: GroupBadgePart[];
    /** The colours and badge the manager opened with, for its reset buttons. */
    openedColors?: number[];
    openedBadgeParts?: GroupBadgePart[];
}
