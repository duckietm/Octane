import type { FC } from 'react';
import { GroupInvitationText, getGroupResultText, getInvitationSettingsModeText } from '../../../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useGroupInvitationActions } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useGroupInvitationsStore } from '../../../../state/groupInvitationsStore';
import { HandheldGroupInvitationSettingsView } from './HandheldGroupInvitationSettingsView';

/** The modes AIR's invitation_mode dropdown offers: friends, users in my relationship status, nobody. */
export const INVITATION_SETTINGS_MODES = [0, 1, 2] as const;

/**
 * AIR's GroupInvitationSettingsView: who may invite the player to a group. The dropdown stays disabled until the
 * saved setting arrived (3946) and while a save is in flight; a change saves at once (9499). A failed save shows its
 * groups.result text and the setting the server still has.
 */
export const GroupInvitationSettingsView: FC = () => {
    const isOpen = useGroupInvitationsStore((state) => state.isSettingsOpen);
    const mode = useGroupInvitationsStore((state) => state.settingsMode);
    const isPending = useGroupInvitationsStore((state) => state.settingsPending);
    const error = useGroupInvitationsStore((state) => state.settingsError);
    const { saveGroupInvitationSettings } = useGroupInvitationActions();
    const isHandheld = useIsHandheld();

    if (!isOpen) return null;

    const close = () => useGroupInvitationsStore.getState().closeSettings();
    const isDisabled = mode === null || isPending;
    const errorText = error ? getGroupResultText(error) : '';
    const choose = (next: number) => {
        if (next !== mode) saveGroupInvitationSettings(next);
    };

    if (isHandheld) return <HandheldGroupInvitationSettingsView errorText={errorText} isDisabled={isDisabled} mode={mode} onChoose={choose} onClose={close} />;

    return (
        <NativeTextTree>
            <OctaneCardView
                className="octane-groups-window octane-group-invitation-settings"
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                isResizable={false}
                theme="primary-slim"
                uniqueKey="group-invitation-settings"
            >
                <OctaneCardHeaderView headerText={GroupInvitationText.settingsTitle()} onCloseClick={close} />
                <OctaneCardContentView className="octane-groups-content octane-group-invitation-settings__content">
                    <Text small bold>
                        {GroupInvitationText.settingsAllow()}
                    </Text>
                    <Select
                        aria-label={GroupInvitationText.settingsAllow()}
                        className="octane-groups-select form-select form-select-sm w-full"
                        disabled={isDisabled}
                        value={mode ?? 0}
                        onChange={(event) => choose(parseInt(event.target.value, 10))}
                    >
                        {INVITATION_SETTINGS_MODES.map((value) => (
                            <option key={value} value={value}>
                                {getInvitationSettingsModeText(value)}
                            </option>
                        ))}
                    </Select>
                    {errorText && (
                        <Text small className="octane-group-invitation__error" role="alert">
                            {errorText}
                        </Text>
                    )}
                    <Text small italics variant="muted">
                        {GroupInvitationText.settingsException()}
                    </Text>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
