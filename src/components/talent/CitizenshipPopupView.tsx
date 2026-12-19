import type { FC } from 'react';
import { GetConfigurationValue, localizeWithFallback, TALENT_TRACK_CITIZENSHIP } from '../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { AirModalDialog } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { TalentImageView } from './TalentImageView';

interface CitizenshipPopupViewProps {
    onClose: () => void;
    onOpenTrack: (name: string) => void;
}

/**
 * Official CitizenshipPopupController (`citizenship_welcome`, 480x302): the welcome of a new user,
 * with the button that opens the citizenship track and the "look around first" link. No close box.
 * Drawn in the reward track's AIR frame; the subtitle leads the copy panel instead of sitting above the frame.
 */
export const CitizenshipPopupView: FC<CitizenshipPopupViewProps> = ({ onClose, onOpenTrack }) => {
    const library = GetConfigurationValue<string>('image.library.url', '');

    return (
        <NativeTextTree>
            <AirModalDialog
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                noCloseButton
                caption={localizeWithFallback('citizenship.promo.popup.title', 'Hi there! Nice to meet you!')}
                className="octane-citizenship-popup"
                frameStyle={3}
                width={480}
                onClose={onClose}
            >
                <div className="octane-citizenship-popup__body">
                    <div className="octane-citizenship-popup__copy">
                        <div className="octane-citizenship-popup__subtitle">
                            {localizeWithFallback('citizenship.promo.popup.subtitle', 'WELCOME TO HABBO!')}
                        </div>
                        <div className="octane-citizenship-popup__heading">
                            {localizeWithFallback('citizenship.promo.popup.heading', 'You are entering a world of magic and wonder.')}
                        </div>
                        <div className="octane-citizenship-popup__text">
                            {localizeWithFallback('citizenship.promo.popup.description.1', 'We want the hotel to be fun and safe for everyone.')}
                        </div>
                        <div className="octane-citizenship-popup__text">
                            {localizeWithFallback('citizenship.promo.popup.description.2', 'It is fun, it is quick and there are prizes.')}
                        </div>
                        <div className="octane-citizenship-popup__actions">
                            <BaseButton
                                className="octane-talent-button"
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onOpenTrack(TALENT_TRACK_CITIZENSHIP);
                                }}
                            >
                                {localizeWithFallback('citizenship.promo.popup.open.button', "Yes, let's do it!")}
                            </BaseButton>
                            <BaseButton className="octane-talent-dialog__decline" type="button" onClick={onClose}>
                                {localizeWithFallback('citizenship.promo.popup.close.button', 'Thanks, but I want to look around first')}
                            </BaseButton>
                        </div>
                    </div>
                    <TalentImageView className="octane-citizenship-popup__image" src={`${library}talent/welcome.png`} />
                </div>
            </AirModalDialog>
        </NativeTextTree>
    );
};
