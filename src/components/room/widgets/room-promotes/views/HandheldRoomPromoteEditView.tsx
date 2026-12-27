import type { FC } from 'react';
import { LocalizeText, localizeWithFallback, ROOM_EVENT_DESCRIPTION_MAX_LENGTH, ROOM_EVENT_NAME_MAX_LENGTH } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../../common/handheld/HandheldCenterCard';

interface HandheldRoomPromoteEditViewProps {
    name: string;
    description: string;
    nameError?: string | null;
    descriptionError?: string | null;
    onName: (value: string) => void;
    onDescription: (value: string) => void;
    onSave: () => void;
    onEnd: () => void;
    onClose: () => void;
}

/**
 * Editing the room's event on a phone (HandheldOnboarding.css): a centred card with the name and description as
 * 16 px fields (25 and 100 characters, as on the desktop), what is wrong with a text under its field, and "Edit" /
 * "End event" as 44 px pills. RoomPromoteEditWidgetView keeps the texts and sends the packets.
 */
export const HandheldRoomPromoteEditView: FC<HandheldRoomPromoteEditViewProps> = (props) => {
    const { name, description, nameError = null, descriptionError = null, onName, onDescription, onSave, onEnd, onClose } = props;

    return (
        <HandheldCenterCard
            actions={
                <>
                    <BaseButton className="octane-handheld-rx__button octane-handheld-promote-edit__end" onClick={onEnd}>
                        {localizeWithFallback('navigator.eventsettings.end', 'End event')}
                    </BaseButton>
                    <BaseButton className="octane-handheld-rx__button is-primary" onClick={onSave}>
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
                    maxLength={ROOM_EVENT_NAME_MAX_LENGTH}
                    placeholder={LocalizeText('navigator.eventsettings.name')}
                    type="text"
                    value={name}
                    onChange={(event) => onName(event.target.value)}
                />
            </label>
            {nameError && (
                <div className="octane-handheld-promote-edit__error" role="alert">
                    {nameError}
                </div>
            )}
            <label className="octane-handheld-rx__field">
                <span className="octane-handheld-rx__field-label">{LocalizeText('navigator.eventsettings.desc')}</span>
                <textarea
                    className="octane-handheld-promote-edit__textarea"
                    maxLength={ROOM_EVENT_DESCRIPTION_MAX_LENGTH}
                    placeholder={LocalizeText('navigator.eventsettings.desc')}
                    rows={3}
                    value={description}
                    onChange={(event) => onDescription(event.target.value)}
                />
            </label>
            {descriptionError && (
                <div className="octane-handheld-promote-edit__error" role="alert">
                    {descriptionError}
                </div>
            )}
        </HandheldCenterCard>
    );
};
