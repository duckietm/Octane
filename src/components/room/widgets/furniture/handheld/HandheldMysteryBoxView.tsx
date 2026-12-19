import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../../../../api/utils/LocalizeText';
import { HandheldFurniButton, HandheldFurniCard, HandheldFurniHero } from './HandheldFurniDialogParts';

export interface HandheldMysteryBoxViewProps {
    /** Waiting for the key holder (or the box holder), or the prize is in. */
    waiting: boolean;
    /** Whose texts: the box owner's or the other player's. */
    role: 'owner' | 'other';
    /** The prize picture (LayoutPrizeProductImageView), once it is in. */
    prize: ReactNode;
    onClose: () => void;
}

/**
 * A mystery box on a phone: while waiting, the texts of the desktop with a red cancel (which tells the server); the prize
 * as a big reveal with a green close. FurnitureMysteryBoxOpenDialogView keeps the packets.
 */
export const HandheldMysteryBoxView: FC<HandheldMysteryBoxViewProps> = ({ waiting, role, prize, onClose }) => {
    if (waiting) {
        return (
            <HandheldFurniCard
                actions={
                    <HandheldFurniButton tone="danger" onClick={onClose}>
                        {LocalizeText(`mysterybox.dialog.${role}.cancel`)}
                    </HandheldFurniButton>
                }
                className="octane-handheld-fd-mysterybox is-waiting"
                testId="handheld-mysterybox"
                title={LocalizeText(`mysterybox.dialog.${role}.title`)}
                onClose={onClose}
            >
                <p className="octane-handheld-fd__headline is-centred">{LocalizeText(`mysterybox.dialog.${role}.subtitle`)}</p>
                <p className="octane-handheld-fd__text">{LocalizeText(`mysterybox.dialog.${role}.description`)}</p>
                <p className="octane-handheld-fd__hint is-centred">{LocalizeText(`mysterybox.dialog.${role}.waiting`)}</p>
            </HandheldFurniCard>
        );
    }

    return (
        <HandheldFurniCard
            actions={
                <HandheldFurniButton tone="primary" onClick={onClose}>
                    {LocalizeText('mysterybox.reward.close')}
                </HandheldFurniButton>
            }
            className="octane-handheld-fd-mysterybox is-prize"
            testId="handheld-mysterybox"
            title={LocalizeText('mysterybox.reward.title')}
            onClose={onClose}
        >
            <p className="octane-handheld-fd__text is-centred">{LocalizeText('mysterybox.reward.text')}</p>
            <HandheldFurniHero reveal>{prize}</HandheldFurniHero>
        </HandheldFurniCard>
    );
};
