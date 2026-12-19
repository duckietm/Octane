import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../../../../api/utils/LocalizeText';
import { localizeWithFallback } from '../../../../../api/utils/localizeWithFallback';
import { LayoutAvatarImageView } from '../../../../../common/layout/LayoutAvatarImageView';
import { LayoutImage } from '../../../../../common/layout/LayoutImage';
import { HandheldFurniButton, HandheldFurniCard, HandheldFurniHero } from './HandheldFurniDialogParts';

export interface HandheldGiftOpeningViewProps {
    title: string;
    trustedSender: boolean;
    senderName: string | null;
    senderFigure: string | null;
    /** The gift's message before it is opened, the item's name after. */
    text: string | null;
    isOwnerOfFurniture: boolean;
    /** The gift has been opened: the item is shown big. */
    opened: boolean;
    imageUrl: string | null;
    /** Drawn instead of the item's picture: the icon of a present that held currency. */
    icon?: ReactNode;
    /** Club days or currency: it went to the account, so there is nothing to place or keep. */
    accountReward?: boolean;
    placedInRoom: boolean;
    onGiveBack: () => void;
    onOpen: () => void;
    onPlace: () => void;
    /** The desktop's "put in inventory" button (it has no handler there either). */
    onKeepInInventory: (() => void) | null;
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
        accountReward = false,
        placedInRoom,
        onGiveBack,
        onOpen,
        onPlace,
        onKeepInInventory,
        onClose
    } = props;
    const giveBack = senderName ? LocalizeText('widget.furni.present.give_gift', ['name'], [senderName]) : null;

    if (opened) {
        return (
            <HandheldFurniCard
                actions={
                    accountReward ? null : (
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
                <p className="octane-handheld-fd__text is-centred">{LocalizeText('widget.furni.present.message_opened')}</p>
                <p className="octane-handheld-fd__headline is-centred">{text}</p>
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
                <div className="octane-handheld-fd-gift__face">
                    {senderFigure ? (
                        <LayoutAvatarImageView direction={2} figure={senderFigure} headOnly={true} />
                    ) : (
                        <span className="octane-handheld-fd-gift__anonymous" />
                    )}
                </div>
                <div className="octane-handheld-fd-gift__note">
                    <p className="octane-handheld-fd-gift__message">{text}</p>
                    {senderName && <span className="octane-handheld-fd-gift__from">{senderName}</span>}
                </div>
            </div>
        </HandheldFurniCard>
    );
};
