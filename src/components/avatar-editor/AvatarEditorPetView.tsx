import { AvatarFigurePartType } from '@octane/renderer';
import { type FC, type SyntheticEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AvatarEditorThumbnailsHelper,
    CreateLinkEvent,
    GetClubMemberLevel,
    type IAvatarEditorCategory,
    IAvatarEditorCategoryPartItem,
    localizeWithFallback
} from '../../api';
import { slotImageFit } from '../../api/avatar/avatarThumbnailUrls';
import { LayoutCurrencyIcon } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../common/ToggleButton';
import { useAvatarEditor } from '../../hooks';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { AvatarEditorIcon } from './AvatarEditorIcon';
import { AvatarEditorFigureSetView } from './figure-set';
import { HandheldLooksPartsView } from './HandheldLooksPartsView';
import { AvatarEditorAdvancedColorView, AvatarEditorPaletteSetView } from './palette-set';

/** The equipped pet slot in the pets tab header, in pixels (see AvatarEditorView.css). */
const PET_SLOT_SIZE = 35;

export const AvatarEditorPetView: FC<{
    categories: IAvatarEditorCategory[];
}> = (props) => {
    const { categories = [] } = props;
    const [slotThumbnail, setSlotThumbnail] = useState<{ partId: number; url: string }>(null);
    const [advancedColorMode, setAdvancedColorMode] = useState<boolean>(false);
    const thumbnailRequestRef = useRef<number>(0);
    const {
        selectedParts = null,
        selectEditorPart = null,
        selectedColorParts = null,
        maxPaletteCount = 1,
        getFirstSelectableColor = null,
        selectEditorColor = null
    } = useAvatarEditor('selectedParts', 'selectEditorPart', 'selectedColorParts', 'maxPaletteCount', 'getFirstSelectableColor', 'selectEditorColor');
    const hasHC = GetClubMemberLevel() > 0;
    // Phone layout: the worn companion as a strip over the phone's part grid (HandheldLooksPartsView).
    const isHandheld = useIsHandheld();

    const petCategory = categories.length ? categories[0] : null;
    const selectedPetSetId = selectedParts?.['pt'] ?? null;
    const selectedPetColors = selectedColorParts?.['pt'] ?? null;
    const hasColors = !!petCategory?.colorItems?.[0]?.length;

    const selectedPartItem = useMemo(() => {
        if (selectedPetSetId === null || selectedPetSetId === undefined || !petCategory?.partItems) return null;

        return petCategory.partItems.find((item) => item.partSet?.id === selectedPetSetId) ?? null;
    }, [selectedPetSetId, petCategory]);
    const slotThumbUrl = slotThumbnail && selectedPartItem && slotThumbnail.partId === selectedPartItem.id ? slotThumbnail.url : null;

    // Ensure color is initialized when pet tab loads
    useEffect(() => {
        if (!petCategory) return;

        const selectedPalettes = selectedColorParts?.['pt'];

        if (!selectedPalettes || !selectedPalettes.length) selectEditorColor?.('pt', 0, getFirstSelectableColor?.('pt'));
    }, [petCategory, selectedColorParts, selectEditorColor, getFirstSelectableColor]);

    useEffect(() => {
        const requestId = ++thumbnailRequestRef.current;

        if (!selectedPartItem || !selectedPartItem.partSet) {
            setSlotThumbnail(null);

            return;
        }

        let disposed = false;

        const loadThumb = async () => {
            const url = await AvatarEditorThumbnailsHelper.build(
                AvatarFigurePartType.PET,
                selectedPartItem,
                selectedPartItem.usesColor,
                selectedPetColors,
                false,
                'drawing'
            );

            if (!disposed && thumbnailRequestRef.current === requestId && url) setSlotThumbnail({ partId: selectedPartItem.id, url });
        };

        void loadThumb();

        return () => {
            disposed = true;
        };
    }, [selectedPartItem, selectedPetColors]);

    const fitSlotImage = useCallback((event: SyntheticEvent<HTMLImageElement>) => {
        const image = event.currentTarget;
        const fit = slotImageFit(image.naturalWidth, image.naturalHeight, PET_SLOT_SIZE);

        // The image keeps the slot's 35x35 footprint: what the drawing does not fill becomes margin.
        image.style.width = `${fit.width}px`;
        image.style.minWidth = '0';
        image.style.height = `${fit.height}px`;
        image.style.margin = `${(PET_SLOT_SIZE - fit.height) / 2}px ${(PET_SLOT_SIZE - fit.width) / 2}px`;
        image.style.imageRendering = fit.pixelated ? 'pixelated' : 'auto';
    }, []);

    const removePet = useCallback(() => {
        selectEditorPart?.('pt', -1);
        setSlotThumbnail(null);
    }, [selectEditorPart]);

    if (!petCategory || !petCategory.partItems || !petCategory.partItems.length) {
        return (
            <div className={isHandheld ? 'octane-handheld-looks__note' : 'octane-avatar-editor-empty-state'}>
                {localizeWithFallback('octane.avatar_editor.no_companion_pets_available', 'No companion pets available.')}
            </div>
        );
    }

    if (isHandheld) {
        return (
            <HandheldLooksPartsView
                category={petCategory}
                chips={
                    <div className="octane-handheld-looks__equipped">
                        {selectedPartItem && slotThumbUrl ? <img src={slotThumbUrl} alt="" draggable={false} /> : <AvatarEditorIcon icon="pt" />}
                        <span>
                            {selectedPartItem
                                ? localizeWithFallback('octane.avatar_editor.companion_equipped', 'Companion equipped')
                                : localizeWithFallback('octane.avatar_editor.no_companion_selected', 'No companion selected')}
                        </span>
                        {selectedPartItem && (
                            <BaseButton
                                aria-label={localizeWithFallback('octane.avatar_editor.remove_companion', 'Remove companion')}
                                className="octane-handheld-looks__equipped-remove"
                                onClick={removePet}
                            >
                                <AvatarEditorIcon icon="clear" />
                            </BaseButton>
                        )}
                    </div>
                }
                showColours={hasColors}
            />
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-avatar-editor-model octane-avatar-editor-pet-model">
                <div className="octane-avatar-editor-subcategories octane-avatar-editor-pet-subcategories">
                    <ToggleButton type="button" className="category-item" pressed>
                        <AvatarEditorIcon icon="pt" selected />
                    </ToggleButton>
                    <div className="octane-avatar-editor-pet-equipped">
                        {selectedPartItem && slotThumbUrl ? (
                            <img src={slotThumbUrl} alt="" draggable={false} onLoad={fitSlotImage} />
                        ) : (
                            <AvatarEditorIcon icon="pt" />
                        )}
                        <span>
                            {selectedPartItem
                                ? localizeWithFallback('octane.avatar_editor.companion_equipped', 'Companion equipped')
                                : localizeWithFallback('octane.avatar_editor.no_companion_selected', 'No companion selected')}
                        </span>
                        {selectedPartItem && (
                            <BaseButton
                                type="button"
                                className="octane-avatar-editor-pet-remove"
                                aria-label={localizeWithFallback('octane.avatar_editor.remove_companion', 'Remove companion')}
                                onClick={removePet}
                            >
                                <AvatarEditorIcon icon="clear" />
                            </BaseButton>
                        )}
                    </div>
                </div>

                <div className="octane-avatar-editor-parts-grid">
                    <AvatarEditorFigureSetView category={petCategory} columnCount={6} />
                </div>

                {hasColors && (
                    <>
                        <BaseButton
                            type="button"
                            className={`octane-avatar-editor-advanced-color${advancedColorMode ? ' is-active' : ''}`}
                            onClick={() => (hasHC ? setAdvancedColorMode((prev) => !prev) : CreateLinkEvent('habboUI/open/hccenter'))}
                        >
                            {localizeWithFallback('octane.avatar_editor.advanced_color', 'Advanced Color')}
                            <LayoutCurrencyIcon type="hc" />
                        </BaseButton>
                        <div className={`octane-avatar-editor-palettes${maxPaletteCount === 2 ? ' dual-palette' : ''}`}>
                            {maxPaletteCount >= 1 && (
                                <div className="avatar-editor-palette-set-view">
                                    {advancedColorMode ? (
                                        <AvatarEditorAdvancedColorView category={petCategory} paletteIndex={0} />
                                    ) : (
                                        <AvatarEditorPaletteSetView category={petCategory} columnCount={maxPaletteCount === 2 ? 9 : 20} paletteIndex={0} />
                                    )}
                                </div>
                            )}
                            {maxPaletteCount === 2 && (
                                <div className="avatar-editor-palette-set-view">
                                    {advancedColorMode ? (
                                        <AvatarEditorAdvancedColorView category={petCategory} paletteIndex={1} />
                                    ) : (
                                        <AvatarEditorPaletteSetView category={petCategory} columnCount={9} paletteIndex={1} />
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </NativeTextTree>
    );
};
