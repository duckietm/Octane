import { type FC, type PropsWithChildren, useState } from 'react';
import { GetConfigurationValue, UnseenItemCategory } from '../../../../api';
import { LayoutBadgeImageView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useInventoryBadges, useInventoryUnseenTracker } from '../../../../hooks';

export const InventoryBadgeItemView: FC<PropsWithChildren<{ badgeCode: string }>> = (props) => {
    const { badgeCode = null, children = null, ...rest } = props;
    const {
        selectedBadgeCode = null,
        setSelectedBadgeCode = null,
        toggleBadge = null,
        getBadgeId = null
    } = useInventoryBadges('selectedBadgeCode', 'setSelectedBadgeCode', 'toggleBadge', 'getBadgeId');
    const { isUnseen = null } = useInventoryUnseenTracker('isUnseen');
    const unseen = isUnseen(UnseenItemCategory.BADGE, getBadgeId(badgeCode));
    const [isDragging, setIsDragging] = useState(false);

    const onDragStart = (event: React.DragEvent<HTMLDivElement>) => {
        event.dataTransfer.setData('badgeCode', badgeCode);
        event.dataTransfer.setData('source', 'inventory');
        event.dataTransfer.effectAllowed = 'move';
        setIsDragging(true);

        const badgeUrl = GetConfigurationValue<string>('badge.asset.url').replace('%badgename%', badgeCode);
        const img = new Image();
        img.src = badgeUrl;
        event.dataTransfer.setDragImage(img, 20, 20);
    };

    const onDragEnd = () => setIsDragging(false);

    return (
        <NativeTextTree>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: a badge cell the pointer picks up: a press selects it, a double click wears it and a drag carries it to a slot */}
            <div
                draggable
                className={`octane-inventory-thumb octane-inventory-badge-cell ${selectedBadgeCode === badgeCode ? 'is-selected' : ''} ${unseen ? 'is-unseen' : ''} ${isDragging ? 'is-dragging' : ''}`}
                onDoubleClick={() => toggleBadge(badgeCode)}
                onDragEnd={onDragEnd}
                onDragStart={onDragStart}
                onMouseDown={() => setSelectedBadgeCode(badgeCode)}
                {...rest}
            >
                <LayoutBadgeImageView badgeCode={badgeCode} />
                {children}
            </div>
        </NativeTextTree>
    );
};
