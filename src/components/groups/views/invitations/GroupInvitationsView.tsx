import type { FC } from 'react';
import { useGroupInvitationEvents } from '../../../../hooks';
import { GroupInvitationPopupView } from './GroupInvitationPopupView';
import { GroupInvitationSettingsView } from './GroupInvitationSettingsView';
import { GroupInviteFriendsView } from './GroupInviteFriendsView';

/**
 * The invitation windows around the groups overview (popup, settings, invite friends; the list is the overview's list 3),
 * and the one reader of the invitation packets (mounted once, in GroupsView).
 */
export const GroupInvitationsView: FC = () => {
    useGroupInvitationEvents();

    return (
        <>
            <GroupInvitationSettingsView />
            <GroupInviteFriendsView />
            <GroupInvitationPopupView />
        </>
    );
};
