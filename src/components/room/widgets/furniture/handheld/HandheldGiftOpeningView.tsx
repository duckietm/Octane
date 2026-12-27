import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../../../../api/utils/LocalizeText';
import { localizeWithFallback } from '../../../../../api/utils/localizeWithFallback';
import { BaseButton } from '../../../../../common/BaseButton';
import { LayoutAvatarImageView } from '../../../../../common/layout/LayoutAvatarImageView';
import { LayoutImage } from '../../../../../common/layout/LayoutImage';
import { HandheldFurniButton, HandheldFurniCard, HandheldFurniHero } from './HandheldFurniDialogParts';

export interface HandheldGiftOpeningViewProps {
    title: string;
    trustedSender: boolean;
    senderName: string | null;
    senderFigure: string | null;
    /** What the opened gift says, with the item's name in it. */
    openedMessage?: string;
    /** The gift's message before it is opened; after, the item's name when the message does not hold it. */
    text: string | null;
    isOwnerOfFurniture: boolean;
    /** The gift has been opened: the item is shown big. */
    opened: boolean;
    imageUrl: string | null;
    /** Drawn instead of the item's picture: the icon of a present that held currency. */
    icon?: ReactNode;
    /** Club days or currency (it went to the account) or a floor or wallpaper: there is no furni to place or keep. */
    nothingToPlace?: boolean;
    placedInRoom: boolean;
    onGiveBack: () => void;
    onOpen: () => void;
    onPlace: () => void;
    /** The desktop's "put in inventory" button (it has no handler there either). */
    onKeepInInventory: (() => void) | null;
    /** Opens the sender's profile; none for a gift without a name. */
    onSender?: (() => void) | null;
    onClose: () => void;
}

/**
 * A gift on a phone: before it is opened, the warning strip, the card from the sender (face, message, name) and the
 * open button; once opened, the item big on a glow with "place in room" in green. FurnitureGiftOpeningView keeps the
 * hook, the placement and the gift-back link.
 */
export const HandheldGiftOpeningView: FC<HandheldGiftOpeningViewProps> = (props) => {
    const {
        title,
        trustedSender,
        senderName,
        senderFigure,
        text,
        isOwnerOfFurniture,
        opened,
        imageUrl,
        icon = null,
        nothingToPlace = false,
        openedMessage = '',
        onSender = null,
        placedInRoom,
        onGiveBack,
        onOpen,
        onPlace,
        onKeepInInventory,
        onClose
    } = props;
    const giveBack = senderName ? LocalizeText('widget.furni.present.give_gift', ['name'], [senderName]) : null;

    const senderLabel = localizeWithFallback('widget.furni.present.sender.profile_tooltip', 'View profile');
    const face = senderFigure ? (
        <LayoutAvatarImageView direction={2} figure={senderFigure} headOnly={true} />
    ) : (
        <span className="octane-handheld-fd-gift__anonymous" />
    );

    if (opened) {
        return (
            <HandheldFurniCard
                actions={
                    nothingToPlace ? null : (
                        <>
                            {placedInRoom && (
                                <HandheldFurniButton onClick={onKeepInInventory ?? undefined}>
                                    {LocalizeText('widget.furni.present.put_in_inventory')}
                                </HandheldFurniButton>
                            )}
                            <HandheldFurniButton tone="primary" onClick={onPlace}>
                                {LocalizeText(placedInRoom ? 'widget.furni.present.keep_in_room' : 'widget.furni.present.place_in_room')}
                            </HandheldFurniButton>
                        </>
                    )
                }
                className="octane-handheld-fd-gift is-opened"
                testId="handheld-gift"
                title={title}
                onClose={onClose}
            >
                <HandheldFurniHero reveal>
                    {icon ?? (imageUrl && <LayoutImage className="octane-handheld-fd__hero-image" imageUrl={imageUrl} />)}
                </HandheldFurniHero>
                <p className="octane-handheld-fd__text is-centred">{openedMessage}</p>
                {text && <p className="octane-handheld-fd__headline is-centred">{text}</p>}
                {giveBack && (
                    <HandheldFurniButton className="is-wide" onClick={onGiveBack}>
                        {giveBack}
                    </HandheldFurniButton>
                )}
            </HandheldFurniCard>
        );
    }

    return (
        <HandheldFurniCard
            actions={
                isOwnerOfFurniture ? (
                    <>
                        {giveBack && <HandheldFurniButton onClick={onGiveBack}>{giveBack}</HandheldFurniButton>}
                        <HandheldFurniButton tone="primary" onClick={onOpen}>
                            {LocalizeText('widget.furni.present.open_gift')}
                        </HandheldFurniButton>
                    </>
                ) : null
            }
            className="octane-handheld-fd-gift"
            testId="handheld-gift"
            title={title}
            onClose={onClose}
        >
            <div className={`octane-handheld-fd-gift__banner ${trustedSender ? 'is-trusted' : 'is-untrusted'}`}>
                {trustedSender
                    ? localizeWithFallback('gift.trusted.banner.text', 'This gift was sent to you by a staff member.')
                    : localizeWithFallback(
                          'gift.untrusted.banner.text',
                          'NEVER visit websites linked from gift messages. They are almost always scam sites that steal your account.'
                      )}
            </div>
            <div className="octane-handheld-fd-gift__tag">
                {onSender ? (
                    <BaseButton aria-label={senderLabel} className="octane-handheld-fd-gift__face" onClick={onSender}>
                        {face}
                    </BaseButton>
                ) : (
                    <div className="octane-handheld-fd-gift__face">{face}</div>
                )}
                <div className="octane-handheld-fd-gift__note">
                    <p className="octane-handheld-fd-gift__message">{text}</p>
                    {senderName && !onSender && <span className="octane-handheld-fd-gift__from">{senderName}</span>}
                    {senderName && onSender && (
                        <BaseButton className="octane-handheld-fd-gift__from" onClick={onSender}>
                            {senderName}
                        </BaseButton>
                    )}
                </div>
            </div>
        </HandheldFurniCard>
    );
};
