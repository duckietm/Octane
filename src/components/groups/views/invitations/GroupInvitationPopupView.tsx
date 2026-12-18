import { FC, useState } from 'react';
import { GroupInvitationText, getGroupResultText, getInvitationInviterText } from '../../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { Button, Column, Flex, LayoutBadgeImageView, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useGroupInvitationActions } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { selectPopupInvitation, useGroupInvitationsStore } from '../../../../state/groupInvitationsStore';
import { HandheldGroupInvitationPopupView } from './HandheldGroupInvitationPopupView';

export type InvitationSuppressScope = 'room' | 'all';

/**
 * AIR's GroupInvitationView: the popup of a newly pushed invitation, one at a time. Accept / reject answer it (both
 * locked while an answer is in flight), "decide later" (and the close button) leaves it pending and shows the next.
 * "Don't show again this session" stops further popups in this room or everywhere; a failed answer shows its
 * groups.result text inside the popup.
 */
export const GroupInvitationPopupView: FC = () => {
    const invitation = useGroupInvitationsStore(selectPopupInvitation);
    const popupError = useGroupInvitationsStore((state) => state.popupError);
    const isPending = useGroupInvitationsStore(
        (state) => state.rejectAllPending || (state.popupQueue.length > 0 && state.pendingActionIds.includes(state.popupQueue[0]))
    );
    const [suppress, setSuppress] = useState(false);
    const [scope, setScope] = useState<InvitationSuppressScope>('room');
    const { respondGroupInvitation, openGroupInvitationList } = useGroupInvitationActions();
    const isHandheld = useIsHandheld();

    if (!invitation) return null;

    const canScopeRoom = invitation.roomId > 0;
    const effectiveScope: InvitationSuppressScope = canScopeRoom ? scope : 'all';

    const finish = () => setSuppress(false);

    const answer = (accept: boolean) => {
        if (suppress) useGroupInvitationsStore.getState().suppressPopups(effectiveScope, invitation.roomId);

        if (respondGroupInvitation(invitation.invitationId, accept)) finish();
    };

    const later = () => {
        useGroupInvitationsStore.getState().dismissPopup(suppress ? effectiveScope : 'none');
        finish();
    };

    const showAll = () => {
        later();
        openGroupInvitationList();
    };

    const errorText = popupError ? getGroupResultText(popupError) : '';
    const inviterText = getInvitationInviterText(invitation.inviterId, invitation.inviterName);

    if (isHandheld)
        return (
            <HandheldGroupInvitationPopupView
                canScopeRoom={canScopeRoom}
                errorText={errorText}
                invitation={invitation}
                inviterText={inviterText}
                isPending={isPending}
                scope={effectiveScope}
                suppress={suppress}
                onAccept={() => answer(true)}
                onLater={later}
                onReject={() => answer(false)}
                onScope={setScope}
                onShowAll={showAll}
                onSuppress={setSuppress}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView
                aria-label={GroupInvitationText.title()}
                className="octane-groups-window octane-group-invitation"
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                isResizable={false}
                role="dialog"
                theme="primary-slim"
                uniqueKey="group-invitation"
            >
                <OctaneCardHeaderView headerText={GroupInvitationText.title()} onCloseClick={later} />
                <OctaneCardContentView className="octane-groups-content octane-group-invitation__content">
                    <Flex gap={2}>
                        <div className="group-badge octane-group-invitation__badge">
                            <LayoutBadgeImageView badgeCode={invitation.badgeCode} isGroup={true} scale={2} />
                        </div>
                        <Column gap={1} className="octane-group-invitation__copy">
                            <Text bold>{invitation.name}</Text>
                            {invitation.description && (
                                <Text small className="octane-group-invitation__description">
                                    {invitation.description}
                                </Text>
                            )}
                            <Text small italics variant="muted">
                                {inviterText}
                            </Text>
                        </Column>
                    </Flex>
                    <Text small>{GroupInvitationText.question()}</Text>
                    {errorText && (
                        <Text small className="octane-group-invitation__error" role="alert">
                            {errorText}
                        </Text>
                    )}
                    <Flex alignItems="center" gap={1} className="octane-group-invitation__suppress">
                        <label className="flex items-center gap-1">
                            <Checkbox checked={suppress} onCheckedChange={setSuppress} />
                            <Text small>{GroupInvitationText.suppress()}</Text>
                        </label>
                        {canScopeRoom && (
                            <Select
                                aria-label={GroupInvitationText.suppress()}
                                className="octane-groups-select form-select form-select-sm"
                                disabled={!suppress}
                                value={scope}
                                onChange={(event) => setScope(event.target.value === 'all' ? 'all' : 'room')}
                            >
                                <option value="room">{GroupInvitationText.suppressRoom()}</option>
                                <option value="all">{GroupInvitationText.suppressAll()}</option>
                            </Select>
                        )}
                    </Flex>
                    <Flex gap={1} justifyContent="between" className="octane-group-invitation__actions">
                        <Button className="octane-groups-button" disabled={isPending} onClick={() => answer(true)}>
                            {GroupInvitationText.accept()}
                        </Button>
                        <Button className="octane-groups-button" disabled={isPending} onClick={() => answer(false)}>
                            {GroupInvitationText.reject()}
                        </Button>
                        <Button className="octane-groups-button" onClick={later}>
                            {GroupInvitationText.later()}
                        </Button>
                    </Flex>
                    <Text component={BaseButton} type="button" pointer small underline className="octane-group-invitation__all" onClick={showAll}>
                        {GroupInvitationText.listTitle()}
                    </Text>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
