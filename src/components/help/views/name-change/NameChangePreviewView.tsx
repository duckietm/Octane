import type { FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import { LayoutAvatarImageView } from '../../../../common/layout/LayoutAvatarImageView';
import { useUserDataSnapshot } from '../../../../hooks/session/useSessionSnapshots';
import '../../../../css/help/NameChangePreview.css';

/**
 * Client build 128's name preview: the player's own avatar with the name being picked in a chat bubble above it, so
 * the name is seen as others will see it in a room. The current name stands there while the field is empty.
 */
export const NameChangePreviewView: FC<{ name: string }> = ({ name }) => {
    const { figure = '', gender = 'M', userName = '' } = useUserDataSnapshot();
    const shown = (name ?? '').trim() || userName;

    return (
        <div className="octane-name-preview" data-testid="name-change-preview">
            <div className="octane-name-preview__bubble">
                <b className="octane-name-preview__name">{shown}</b>
                <span>: {localizeWithFallback('octane.name_change.preview.message', 'Hello!')}</span>
            </div>
            {figure && <LayoutAvatarImageView className="octane-name-preview__avatar" direction={2} figure={figure} gender={gender} />}
        </div>
    );
};
