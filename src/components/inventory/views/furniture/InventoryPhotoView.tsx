import type { FC } from 'react';
import { type FurnitureItem, localizeWithFallback } from '../../../../api';
import { getInventoryPhoto } from '../../../../api/inventory/InventoryPhoto';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';

/** A photo of the inventory at its real size, with the message that goes with it. */
export const InventoryPhotoView: FC<{ item: FurnitureItem; name: string; onClose: () => void }> = ({ item, name, onClose }) => {
    const isHandheld = useIsHandheld();
    const { url, message } = getInventoryPhoto(item);
    const content = (
        <>
            {url ? (
                <img alt={message || name} className="octane-inventory-photo__image" src={url} />
            ) : (
                <Text>{localizeWithFallback('octane.inventory.photo_missing', 'This photo can not be shown.')}</Text>
            )}
            {message && <Text className="octane-inventory-photo__message">{message}</Text>}
        </>
    );

    if (isHandheld) {
        return (
            <HandheldCenterCard className="octane-inventory-photo" testId="inventory-photo" title={name} onClose={onClose}>
                {content}
            </HandheldCenterCard>
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView className="octane-inventory-photo" isResizable={false} theme="primary-slim" uniqueKey="inventory-photo">
                <OctaneCardHeaderView headerText={name} onCloseClick={onClose} />
                <OctaneCardContentView gap={2}>
                    <div data-testid="inventory-photo">{content}</div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
