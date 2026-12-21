import { type FC, useState } from 'react';
import { GroupInvitationText, getGroupResultText, getInvitationInviterText } from '../../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { Button, LayoutBadgeImageView, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useGroupInvitationActions } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { selectPopupInvitation, useGroupInvitationsStore } from '../../../../state/groupInvitationsStore';
import { HandheldGroupInvitationPopupView } from './HandheldGroupInvitationPopupView';

export type InvitationSuppressScope = 'room' | 'all';

/**
 * AIR's GroupInvitationView: the popup of a newly pushed invitation, one at a time. A tinted panel with the badge,
 * the question, the group's name and who invited, Accept / Reject at the left (both locked while an
 * answer is in flight) and "Decide later" at the right, which (like the close button) leaves it pending and shows the
 * next. Under a rule, "Don't show again this session" stops further popups in this room or everywhere; a failed
 * answer shows its groups.result text inside the popup.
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
                    <div className="octane-group-invitation__panel">
                        <div className="octane-group-invitation__badge">
                            <LayoutBadgeImageView badgeCode={invitation.badgeCode} isGroup={true} />
                        </div>
                        <div className="octane-group-invitation__copy">
                            <span className="octane-group-invitation__question">{GroupInvitationText.question()}</span>
                            <span className="octane-group-invitation__name">{invitation.name}</span>
                            <span className="octane-group-invitation__inviter">{inviterText}</span>
                        </div>
                    </div>
                    {errorText && (
                        <Text small className="octane-group-invitation__error" role="alert">
                            {errorText}
                        </Text>
                    )}
                    <div className="octane-group-invitation__actions">
                        <Button className="octane-group-invitation__button is-accept" disabled={isPending} onClick={() => answer(true)}>
                            {GroupInvitationText.accept()}
                        </Button>
                        <Button className="octane-group-invitation__button" disabled={isPending} onClick={() => answer(false)}>
                            {GroupInvitationText.reject()}
                        </Button>
                        <Button className="octane-group-invitation__button is-later" onClick={later}>
                            {GroupInvitationText.later()}
                        </Button>
                    </div>
                    <div className="octane-group-invitation__footer">
                        <label className="octane-group-invitation__suppress">
                            <Checkbox checked={suppress} onCheckedChange={setSuppress} />
                            <span>{GroupInvitationText.suppress()}</span>
                        </label>
                        {canScopeRoom && (
                            <Select
                                aria-label={GroupInvitationText.suppress()}
                                className="octane-groups-select form-select form-select-sm octane-group-invitation__scope"
                                disabled={!suppress}
                                value={scope}
                                onChange={(event) => setScope(event.target.value === 'all' ? 'all' : 'room')}
                            >
                                <option value="room">{GroupInvitationText.suppressRoom()}</option>
                                <option value="all">{GroupInvitationText.suppressAll()}</option>
                            </Select>
                        )}
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
