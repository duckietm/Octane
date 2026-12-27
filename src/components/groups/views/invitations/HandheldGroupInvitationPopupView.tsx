import { type FC, useId } from 'react';
import { GroupInvitationText } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { ToggleButton } from '../../../../common/ToggleButton';
import type { GroupInvitation } from '../../../../state/groupInvitationsStore';
import { HandheldGroupBadge } from '../handheld/HandheldGroupParts';
import type { InvitationSuppressScope } from './GroupInvitationPopupView';

interface HandheldGroupInvitationPopupViewProps {
    invitation: GroupInvitation;
    inviterText: string;
    errorText: string;
    isPending: boolean;
    suppress: boolean;
    scope: InvitationSuppressScope;
    canScopeRoom: boolean;
    onSuppress: (value: boolean) => void;
    onScope: (scope: InvitationSuppressScope) => void;
    onAccept: () => void;
    onReject: () => void;
    onLater: () => void;
    onShowAll: () => void;
}

/** The invitation popup on a phone: a centred card with the group, who invited, the suppression choice and the three answers. */
export const HandheldGroupInvitationPopupView: FC<HandheldGroupInvitationPopupViewProps> = (props) => {
    const { invitation, inviterText, errorText, isPending, suppress, scope, canScopeRoom, onSuppress, onScope, onAccept, onReject, onLater, onShowAll } = props;
    const id = useId();

    return (
        <HandheldCenterCard
            actions={
                <>
                    <BaseButton className="octane-handheld-groups__button is-secondary" onClick={onLater}>
                        {GroupInvitationText.later()}
                    </BaseButton>
                    <BaseButton className="octane-handheld-groups__button is-secondary" disabled={isPending} onClick={onReject}>
                        {GroupInvitationText.reject()}
                    </BaseButton>
                    <BaseButton className="octane-handheld-groups__button is-primary" disabled={isPending} onClick={onAccept}>
                        {GroupInvitationText.accept()}
                    </BaseButton>
                </>
            }
            className="octane-handheld-groups-card is-invitation"
            testId="group-invitation-popup"
            title={GroupInvitationText.title()}
            onClose={onLater}
        >
            <div className="octane-handheld-groups__members-head">
                <HandheldGroupBadge badgeCode={invitation.badgeCode} size="l" />
                <div className="octane-handheld-groups__members-title">
                    <strong>{invitation.name}</strong>
                    <span>{inviterText}</span>
                </div>
            </div>
            {invitation.description && <p className="octane-handheld-groups__card-text">{invitation.description}</p>}
            <p className="octane-handheld-groups__card-text">{GroupInvitationText.question()}</p>
            {errorText && (
                <p className="octane-handheld-groups__note" role="alert">
                    {errorText}
                </p>
            )}
            <div className="octane-handheld-groups__choice" data-checked={suppress}>
                <label className="octane-handheld-groups__choice-label" htmlFor={`${id}-suppress`}>
                    <Checkbox aria-labelledby={`${id}-suppress-text`} checked={suppress} id={`${id}-suppress`} onCheckedChange={onSuppress} />
                    <span className="octane-handheld-groups__choice-text" id={`${id}-suppress-text`}>
                        {GroupInvitationText.suppress()}
                    </span>
                </label>
            </div>
            {suppress && canScopeRoom && (
                <fieldset aria-label={GroupInvitationText.suppress()} className="octane-handheld-groups__filters min-w-auto">
                    <ToggleButton className="octane-handheld-groups__filter" pressed={scope === 'room'} onPressedChange={() => onScope('room')}>
                        {GroupInvitationText.suppressRoom()}
                    </ToggleButton>
                    <ToggleButton className="octane-handheld-groups__filter" pressed={scope === 'all'} onPressedChange={() => onScope('all')}>
                        {GroupInvitationText.suppressAll()}
                    </ToggleButton>
                </fieldset>
            )}
            <BaseButton className="octane-handheld-groups__row-button" onClick={onShowAll}>
                <span>{GroupInvitationText.listTitle()}</span>
            </BaseButton>
        </HandheldCenterCard>
    );
};
