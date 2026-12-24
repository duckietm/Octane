import { CreateLinkEvent } from '@octane/renderer';
import type { FC } from 'react';
import { LocalizeText } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { useCatalogStore } from '../../../../../hooks/catalog/catalogStore';

interface CatalogClubUpgradeButtonProps {
    onOpenClubCenter?: () => void;
}

const openClubCenter = () => {
    useCatalogStore.getState().rememberPageBeforeClub();
    CreateLinkEvent('habboUI/open/hccenter');
};

// Replaces the purchase buttons of an offer the player's club level does not unlock: a short
// explanation and one button that opens the club centre.
export const CatalogClubUpgradeButton: FC<CatalogClubUpgradeButtonProps> = ({ onOpenClubCenter = openClubCenter }) => (
    <NativeTextTree>
        <div className="octane-catalog-club-upgrade flex min-w-0 grow items-center justify-end gap-2">
            <span className="octane-catalog-club-upgrade-caption min-w-0 truncate">{LocalizeText('catalog.buy.widget.get.vip.to.unlock.this.product')}</span>
            <BaseButton className="octane-catalog-standard-button octane-catalog-club-upgrade-button shrink-0" type="button" onClick={onOpenClubCenter}>
                {LocalizeText('catalog.buy.widget.get.vip.button')}
            </BaseButton>
        </div>
    </NativeTextTree>
);
