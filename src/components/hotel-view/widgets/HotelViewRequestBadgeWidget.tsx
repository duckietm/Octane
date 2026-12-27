import type { FC } from 'react';
import { localizeWithFallback } from '../../../api';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useBadgeRequest } from '../../../hooks';

/** The button that claims the badge behind a request code: it shows only while the player can still claim it. */
export const HotelViewRequestBadgeWidget: FC<{ requestCode: string; buttonText: string }> = ({ requestCode, buttonText }) => {
    const { state, claim } = useBadgeRequest(requestCode);

    if (state !== 'open' && state !== 'claiming') return null;

    return (
        <NativeTextTree>
            <BaseButton type="button" disabled={state === 'claiming'} onClick={claim}>
                {buttonText || localizeWithFallback('octane.hotel_view.claim_badge', 'Claim badge')}
            </BaseButton>
        </NativeTextTree>
    );
};
