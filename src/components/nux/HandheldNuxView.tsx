import type { FC } from 'react';
import { localizeWithFallback } from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { HandheldCenterCard } from '../../common/handheld/HandheldCenterCard';
import { LibraryImageView } from '../help/habbo-way/HabboWayPagerView';

export interface HandheldNuxGiftOption {
    name: string;
    /** The option's picture, or '' when it has none. */
    thumbnail: string;
}

export interface HandheldNuxGiftStep {
    /** The caption with the step count ("Choose a gift 1/2"). */
    title: string;
    options: readonly HandheldNuxGiftOption[];
}

interface HandheldNuxViewProps {
    /** The image library base URL (`image.library.url`). */
    library: string;
    oldUserOffer: boolean;
    onAcceptOldUserOffer: () => void;
    onRejectOldUserOffer: () => void;
    giftStep: HandheldNuxGiftStep | null;
    onSelectGift: (index: number) => void;
    lobbyOffer: boolean;
    onHideLobbyOffer: () => void;
    onGoToLobby: () => void;
}

/**
 * The new user offers on a phone (HandheldOnboarding.css), each a centred card with the desktop's picture, text and
 * buttons as 44 px pills: the old user offer (close or "No thanks" asks before skipping it for good), the gift choice
 * (no close, one card per option, side by side on its side) and the lobby offer. NuxView keeps the dialogs and packets.
 */
export const HandheldNuxView: FC<HandheldNuxViewProps> = (props) => {
    const { library, oldUserOffer, onAcceptOldUserOffer, onRejectOldUserOffer, giftStep, onSelectGift, lobbyOffer, onHideLobbyOffer, onGoToLobby } = props;

    return (
        <>
            {oldUserOffer && (
                <HandheldCenterCard
                    actions={
                        <>
                            <BaseButton className="octane-handheld-rx__button" onClick={onRejectOldUserOffer}>
                                {localizeWithFallback('nux.offer.old.user.button.skip', 'No thanks!')}
                            </BaseButton>
                            <BaseButton className="octane-handheld-rx__button is-primary" onClick={onAcceptOldUserOffer}>
                                {localizeWithFallback('nux.offer.old.user.button.verify', 'Verify and get gifts')}
                            </BaseButton>
                        </>
                    }
                    className="octane-handheld-onboarding-card octane-handheld-nux is-old-user"
                    testId="handheld-nux-old-user"
                    title={localizeWithFallback('notification.notification.nux.popup.title', 'Welcome to Habbo')}
                    onClose={onRejectOldUserOffer}
                >
                    <div className="octane-handheld-nux__banner">
                        <LibraryImageView className="octane-handheld-nux__banner-image" src={`${library}nux/nux_cropped_frank.png`} />
                        <span className="octane-handheld-nux__headline">{localizeWithFallback('nux.offer.old.user.title', 'Want some gifts?')}</span>
                    </div>
                    <p className="octane-handheld-rx__text">{localizeWithFallback('nux.offer.old.user.summary', '')}</p>
                </HandheldCenterCard>
            )}
            {giftStep && (
                <HandheldCenterCard className="octane-handheld-onboarding-card octane-handheld-nux is-gifts" testId="handheld-nux-gifts" title={giftStep.title}>
                    <div className="octane-handheld-nux__banner">
                        <LibraryImageView className="octane-handheld-nux__banner-image" src={`${library}nux/nux_present.png`} />
                        <span className="octane-handheld-nux__headline">{localizeWithFallback('nux.gift.selection.choose.one', 'Get your free gift!')}</span>
                    </div>
                    <ul className="octane-handheld-nux__gifts">
                        {giftStep.options.map((option, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: a gift option is chosen by its position in the step, and it has no id
                            <li key={index} className="octane-handheld-nux__gift">
                                <span className="octane-handheld-nux__gift-thumb">{!!option.thumbnail && <LibraryImageView src={option.thumbnail} />}</span>
                                <span className="octane-handheld-nux__gift-name">{option.name}</span>
                                <BaseButton
                                    aria-label={`${localizeWithFallback('nux.gift.selection.button.get', 'Get this')}: ${option.name}`}
                                    className="octane-handheld-rx__button is-primary octane-handheld-nux__gift-get"
                                    onClick={() => onSelectGift(index)}
                                >
                                    {localizeWithFallback('nux.gift.selection.button.get', 'Get this')}
                                </BaseButton>
                            </li>
                        ))}
                    </ul>
                </HandheldCenterCard>
            )}
            {lobbyOffer && (
                <HandheldCenterCard
                    actions={
                        <BaseButton className="octane-handheld-rx__button is-primary" onClick={onGoToLobby}>
                            {localizeWithFallback('nux.offer.noob.lobby.button', 'Go to the room!')}
                        </BaseButton>
                    }
                    className="octane-handheld-onboarding-card octane-handheld-nux is-lobby"
                    testId="handheld-nux-lobby"
                    title={localizeWithFallback('notification.notification.nux.popup.title', 'Welcome to Habbo')}
                    onClose={onHideLobbyOffer}
                >
                    <LibraryImageView className="octane-handheld-nux__lobby-image" src={`${library}nux/NUXroom_prompt.png`} />
                    <p className="octane-handheld-rx__text">{localizeWithFallback('nux.offer.noob.lobby.summary', 'Go to the room to meet other users.')}</p>
                </HandheldCenterCard>
            )}
        </>
    );
};
