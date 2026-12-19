import { type FC, useId } from 'react';
import { localizeWithFallback } from '../../api';
import { DraggableWindow, LayoutAvatarImageView } from '../../common';
import { HandheldActionBar, HandheldPageButton } from '../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { Radio } from '../../common/Radio';

export interface HandheldFirstLoginTemplate {
    templateId: number;
    title: string;
    description?: string;
    thumbnail?: string;
}

interface HandheldFirstLoginSetupViewProps {
    figure: string;
    templates: readonly HandheldFirstLoginTemplate[];
    /** The chosen starter room, or null for none. */
    selectedTemplateId: number | null;
    onSelect: (templateId: number | null) => void;
    onChangeLook: () => void;
    onDone: () => void;
    onClose: () => void;
}

/**
 * The welcome of a new player on a phone (HandheldOnboarding.css): a sheet with the intro, the look as a card (avatar
 * and the button to the avatar editor) and the starter rooms as 48 px radio cards, "Done" in the bar at the bottom.
 * Upright it reads top to bottom; on its side the look stands in a column at the left and the rooms scroll at the
 * right. FirstLoginSetupView keeps the offer, the choice and the answer.
 */
export const HandheldFirstLoginSetupView: FC<HandheldFirstLoginSetupViewProps> = (props) => {
    const { figure, templates, selectedTemplateId, onSelect, onChangeLook, onDone, onClose } = props;
    const roomsTitleId = useId();

    const roomRow = (id: number | null, title: string, description: string, thumbnail = '') => (
        <label key={id ?? 'none'} className={`octane-handheld-onboarding__room${selectedTemplateId === id ? ' is-selected' : ''}`}>
            <Radio checked={selectedTemplateId === id} name="handheld-first-login-room" onCheckedChange={() => onSelect(id)} />
            {!!thumbnail && (
                <img
                    alt=""
                    className="octane-handheld-onboarding__room-thumb"
                    src={thumbnail}
                    onError={(event) => {
                        event.currentTarget.style.visibility = 'hidden';
                    }}
                />
            )}
            <span className="octane-handheld-onboarding__room-text">
                <span className="octane-handheld-onboarding__room-title">{title}</span>
                {!!description && <span className="octane-handheld-onboarding__hint">{description}</span>}
            </span>
        </label>
    );

    return (
        <DraggableWindow handheldSheet uniqueKey="first-login-setup">
            <HandheldSheetFrame
                className="octane-handheld-onboarding octane-handheld-first-login"
                icon="icon-house"
                title={localizeWithFallback('first_login.title', 'Welcome!')}
                onClose={onClose}
            >
                <div className="octane-handheld-onboarding__columns" data-testid="handheld-first-login">
                    <div className="octane-handheld-onboarding__aside">
                        <p className="octane-handheld-onboarding__intro">
                            {localizeWithFallback('first_login.intro', 'Two quick things before you start: your look and your first room.')}
                        </p>
                        <section className="octane-handheld-onboarding__card octane-handheld-onboarding__look">
                            <div className="octane-handheld-onboarding__avatar">
                                <LayoutAvatarImageView direction={2} figure={figure} />
                            </div>
                            <div className="octane-handheld-onboarding__look-body">
                                <h3 className="octane-handheld-onboarding__heading">{localizeWithFallback('first_login.look.title', 'Your look')}</h3>
                                <p className="octane-handheld-onboarding__hint">
                                    {localizeWithFallback('first_login.look.desc', 'This is how others see you. You can change it at any time.')}
                                </p>
                                <HandheldPageButton className="octane-handheld-onboarding__look-button" onClick={onChangeLook}>
                                    {localizeWithFallback('first_login.look.change', 'Change my look')}
                                </HandheldPageButton>
                            </div>
                        </section>
                    </div>
                    <section aria-labelledby={roomsTitleId} className="octane-handheld-onboarding__rooms">
                        <h3 className="octane-handheld-onboarding__heading" id={roomsTitleId}>
                            {localizeWithFallback('first_login.room.title', 'Your first room')}
                        </h3>
                        <div className="octane-handheld-onboarding__room-list">
                            {roomRow(
                                null,
                                localizeWithFallback('first_login.room.skip.title', "No room: I'll create my own"),
                                localizeWithFallback('first_login.room.skip.desc', 'You can create rooms from the navigator whenever you like.')
                            )}
                            {templates.map((template) => roomRow(template.templateId, template.title, template.description ?? '', template.thumbnail ?? ''))}
                        </div>
                    </section>
                </div>
                <HandheldActionBar className="octane-handheld-onboarding__actions">
                    <HandheldPageButton tone="primary" onClick={onDone}>
                        {localizeWithFallback('first_login.done', 'Done')}
                    </HandheldPageButton>
                </HandheldActionBar>
            </HandheldSheetFrame>
        </DraggableWindow>
    );
};
