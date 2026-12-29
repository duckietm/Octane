import { type CollectibleProductData, GetAvatarRenderManager } from '@octane/renderer';
import type { FC } from 'react';
import { GetPixelEffectIcon, ProductTypeEnum } from '../../api';
import unknownIcon from '../../assets/images/collectibles/collectables_icon_curator_stamp_small.png';
import unknownImage from '../../assets/images/collectibles/image_frank_dont_know.png';
import {
    LayoutAvatarImageView,
    LayoutBadgeImageView,
    LayoutChatStyleImageView,
    LayoutFurniIconImageView,
    LayoutFurniImageView,
    LayoutPetImageView
} from '../../common';
import { CollectibleProductType } from '../../hooks/collectibles/collectibles.helpers';
import { useUserDataSnapshot } from '../../hooks/session/useSessionSnapshots';
import { CollectibleChatStylePreviewView } from './CollectibleChatStylePreviewView';
import { CollectibleEffectPreviewView } from './CollectibleEffectPreviewView';

/** `previewImage` of clothing: the user's own avatar with the sets put on, those of the other gender left out. */
const CollectibleClothingPreviewView: FC<{ figureSetIds: number[] }> = ({ figureSetIds }) => {
    const { figure = '', gender = '' } = useUserDataSnapshot();
    const manager = GetAvatarRenderManager();
    const sets = figureSetIds.filter((id) => manager.isValidFigureSetForGender(id, gender));

    return <LayoutAvatarImageView direction={2} figure={manager.getFigureStringWithFigureIds(figure, gender, sets) || figure} gender={gender} />;
};

/**
 * `CollectiblesController.previewIcon` / `previewImage`: a collectible's picture. A furni shows itself, a badge its
 * badge, a pet its pet; clothing and effects their furni or effect icon and, large, the user's own avatar wearing
 * them; a chat style its bubble picture and, large, a bubble with `chatName` or the user's own name. Anything else is
 * the "don't know" image.
 */
export const CollectibleProductImageView: FC<{ product: CollectibleProductData; icon?: boolean; chatName?: string }> = ({
    product,
    icon = false,
    chatName = ''
}) => {
    if (!product) return <img alt="" className="octane-collectibles-unknown" draggable={false} src={icon ? unknownIcon : unknownImage} />;

    const classId = Number(product.itemTypeId);

    switch (product.productTypeId) {
        case CollectibleProductType.FLOOR:
        case CollectibleProductType.CLOTHING:
        case CollectibleProductType.WALL: {
            if (!icon && product.productTypeId === CollectibleProductType.CLOTHING && product.figureSetIds?.length)
                return <CollectibleClothingPreviewView figureSetIds={product.figureSetIds} />;

            if (!Number.isFinite(classId)) break;

            const productType = product.productTypeId === CollectibleProductType.WALL ? ProductTypeEnum.WALL : ProductTypeEnum.FLOOR;

            return icon ? (
                <LayoutFurniIconImageView productClassId={classId} productType={productType} />
            ) : (
                <LayoutFurniImageView direction={2} productClassId={classId} productType={productType} />
            );
        }
        case CollectibleProductType.EFFECT: {
            if (!(classId > 0)) break;

            if (!icon) return <CollectibleEffectPreviewView effect={classId} />;

            const iconUrl = GetPixelEffectIcon(classId);

            if (iconUrl) return <img alt="" className="octane-collectibles-unknown" draggable={false} src={iconUrl} />;
            break;
        }
        case CollectibleProductType.CHAT_STYLE:
            if (!Number.isInteger(classId) || classId < 0) break;

            return icon ? <LayoutChatStyleImageView styleId={classId} /> : <CollectibleChatStylePreviewView key={classId} name={chatName} styleId={classId} />;
        case CollectibleProductType.BADGE:
            return <LayoutBadgeImageView badgeCode={product.itemTypeId} scale={icon ? 1 : 2} />;
        case CollectibleProductType.PET:
            if (product.petFigure) return <LayoutPetImageView direction={2} figure={product.petFigure} headOnly={icon} />;
            break;
    }

    return <img alt="" className="octane-collectibles-unknown" draggable={false} src={icon ? unknownIcon : unknownImage} />;
};
