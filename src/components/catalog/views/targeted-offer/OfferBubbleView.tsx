import type { TargetedOfferData } from '@octane/renderer';
import { FriendlyTime, LocalizeText } from '../../../../api';
import { getTargetedOfferIcon, getTargetedOfferText } from '../../../../api/catalog/TargetedOfferText';
import { LayoutNotificationBubbleView, Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';

export const OfferBubbleView = (props: { offer: TargetedOfferData; secondsLeft: number | null; onOpen: () => void }) => {
    const { offer = null, secondsLeft = null, onOpen = null } = props;

    if (!offer) return null;

    return (
        <NativeTextTree>
            <LayoutNotificationBubbleView fadesOut={false} closeOnClick={false} gap={2} onClick={() => onOpen()} onClose={null}>
                <div className="octane-targeted-offer-icon" style={{ backgroundImage: `url(${getTargetedOfferIcon(offer)})` }} />
                <div className="flex flex-col">
                    <Text className="ubuntu-bold" variant="light">
                        {getTargetedOfferText(offer, offer.title)}
                    </Text>
                    {secondsLeft !== null && (
                        <Text small variant="light">
                            {LocalizeText('targeted.offer.minimized.timeleft', ['timeleft'], [FriendlyTime.format(secondsLeft)])}
                        </Text>
                    )}
                </div>
            </LayoutNotificationBubbleView>
        </NativeTextTree>
    );
};
