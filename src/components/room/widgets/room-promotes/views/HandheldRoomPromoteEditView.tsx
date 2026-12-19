import type { FC } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../../common/handheld/HandheldCenterCard';

interface HandheldRoomPromoteEditViewProps {
    name: string;
    description: string;
    onName: (value: string) => void;
    onDescription: (value: string) => void;
    onSave: () => void;
    onEnd: () => void;
    onClose: () => void;
}

/**
 * Editing the room's event on a phone (HandheldOnboarding.css): a centred card with the name and description as
 * 16 px fields (64 characters each, as on the desktop) and "Edit" / "End event" as 44 px pills; Edit waits for both
 * texts. RoomPromoteEditWidgetView keeps the texts and sends the packets.
 */
export const HandheldRoomPromoteEditView: FC<HandheldRoomPromoteEditViewProps> = (props) => {
    const { name, description, onName, onDescription, onSave, onEnd, onClose } = props;

    return (
        <HandheldCenterCard
            actions={
                <>
                    <BaseButton className="octane-handheld-rx__button octane-handheld-promote-edit__end" onClick={onEnd}>
                        {localizeWithFallback('navigator.eventsettings.end', 'End event')}
                    </BaseButton>
                    <BaseButton className="octane-handheld-rx__button is-primary" disabled={!name || !description} onClick={onSave}>
                        {LocalizeText('navigator.eventsettings.edit')}
                    </BaseButton>
                </>
            }
            className="octane-handheld-onboarding-card octane-handheld-promote-edit"
            testId="handheld-room-promote-edit"
            title={LocalizeText('navigator.eventsettings.editcaption')}
            onClose={onClose}
        >
            <label className="octane-handheld-rx__field">
                <span className="octane-handheld-rx__field-label">{LocalizeText('navigator.eventsettings.name')}</span>
                <input
                    autoComplete="off"
                    className="octane-handheld-rx__input"
                    enterKeyHint="next"
                    maxLength={64}
                    placeholder={LocalizeText('navigator.eventsettings.name')}
                    type="text"
                    value={name}
                    onChange={(event) => onName(event.target.value)}
                />
            </label>
            <label className="octane-handheld-rx__field">
                <span className="octane-handheld-rx__field-label">{LocalizeText('navigator.eventsettings.desc')}</span>
                <textarea
                    className="octane-handheld-promote-edit__textarea"
                    maxLength={64}
                    placeholder={LocalizeText('navigator.eventsettings.desc')}
                    rows={3}
                    value={description}
                    onChange={(event) => onDescription(event.target.value)}
                />
            </label>
        </HandheldCenterCard>
    );
};
