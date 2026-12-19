import type { IPartColor } from '@octane/renderer';
import type { CSSProperties, FC } from 'react';
import type { IAvatarEditorCategory } from '../../../api';
import { useAvatarEditor } from '../../../hooks';
import { AvatarEditorPaletteSetItem } from './AvatarEditorPaletteSetItemView';

export const AvatarEditorPaletteSetView: FC<{
    category: IAvatarEditorCategory;
    paletteIndex: number;
    columnCount: number;
}> = (props) => {
    const { category = null, paletteIndex = -1, columnCount = 3 } = props;
    const { selectedColorParts = null, selectEditorColor = null } = useAvatarEditor('selectedColorParts', 'selectEditorColor');

    const isPartColorSelected = (partColor: IPartColor) => {
        if (
            !category ||
            !category.setType ||
            !selectedColorParts ||
            !selectedColorParts[category.setType] ||
            !selectedColorParts[category.setType][paletteIndex]
        )
            return false;

        const selectedColorPart = selectedColorParts[category.setType][paletteIndex];

        return selectedColorPart.id === partColor.id;
    };

    return (
        <div className="avatar-editor-palette-grid" style={{ '--avatar-editor-palette-columns': columnCount } as CSSProperties}>
            {category.colorItems[paletteIndex].map((item) => (
                <AvatarEditorPaletteSetItem
                    key={item.id}
                    isSelected={isPartColorSelected(item)}
                    partColor={item}
                    onClick={() => selectEditorColor(category.setType, paletteIndex, item.id)}
                />
            ))}
        </div>
    );
};
