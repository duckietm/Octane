import type { FC } from 'react';
import { isClothesShopOffered, LocalizeText, localizeWithFallback, openClothesShop } from '../../../api';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../hooks/handheld/useHandheldLayout';

/** AIR's text for a category the player has nothing in, with the way to the clothes shop. */
export const AvatarEditorEmptyCategoryView: FC = () => {
    const isHandheld = useIsHandheld();

    return (
        <NativeTextTree>
            <div className={isHandheld ? 'octane-handheld-looks__note' : 'octane-avatar-editor-effects-empty'}>
                <b>{LocalizeText('avatar.editor.content.title')}</b>
                <span>{LocalizeText('avatar.editor.content.notification')}</span>
                {isClothesShopOffered() && (
                    <BaseButton className={isHandheld ? 'octane-handheld-looks__quiet' : 'octane-avatar-editor-effects-shop'} onClick={openClothesShop}>
                        {localizeWithFallback('octane.avatar_editor.get_more', 'Get more')}
                    </BaseButton>
                )}
            </div>
        </NativeTextTree>
    );
};
