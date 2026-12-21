import { type FC, useId } from 'react';
import { GroupInvitationText, getInvitationSettingsModeText } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { Radio } from '../../../../common/Radio';
import { INVITATION_SETTINGS_MODES } from './GroupInvitationSettingsView';

interface HandheldGroupInvitationSettingsViewProps {
    mode: number | null;
    isDisabled: boolean;
    errorText: string;
    onChoose: (mode: number) => void;
    onClose: () => void;
}

/** Who may invite the player, on a phone: a centred card of three 44 px radio rows and the exception note. */
export const HandheldGroupInvitationSettingsView: FC<HandheldGroupInvitationSettingsViewProps> = ({ mode, isDisabled, errorText, onChoose, onClose }) => {
    const id = useId();

    return (
        <HandheldCenterCard
            actions={
                <BaseButton className="octane-handheld-groups__button is-primary" onClick={onClose}>
                    Ok
                </BaseButton>
            }
            className="octane-handheld-groups-card is-invitation-settings"
            testId="group-invitation-settings"
            title={GroupInvitationText.settingsTitle()}
            onClose={onClose}
        >
            <p className="octane-handheld-groups__card-text">{GroupInvitationText.settingsAllow()}</p>
            {INVITATION_SETTINGS_MODES.map((value) => (
                <div key={value} className="octane-handheld-groups__choice" data-checked={mode === value}>
                    <label className="octane-handheld-groups__choice-label" htmlFor={`${id}-${value}`}>
                        <Radio
                            aria-labelledby={`${id}-${value}-text`}
                            checked={mode === value}
                            disabled={isDisabled}
                            id={`${id}-${value}`}
                            name={`${id}-mode`}
                            onCheckedChange={() => onChoose(value)}
                        />
                        <span className="octane-handheld-groups__choice-text" id={`${id}-${value}-text`}>
                            {getInvitationSettingsModeText(value)}
                        </span>
                    </label>
                </div>
            ))}
            {errorText && (
                <p className="octane-handheld-groups__note" role="alert">
                    {errorText}
                </p>
            )}
            <p className="octane-handheld-groups__note">{GroupInvitationText.settingsException()}</p>
        </HandheldCenterCard>
    );
};
