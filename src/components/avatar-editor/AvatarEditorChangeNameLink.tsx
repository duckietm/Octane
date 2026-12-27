import type { FC } from 'react';
import { DispatchUiEvent, localizeWithFallback } from '../../api';
import { BaseButton } from '../../common/BaseButton';
import { HelpNameChangeEvent } from '../../events';
import { useUserDataSnapshot } from '../../hooks';

/** AIR avatar_name_change: under the player's name while the hotel lets them choose another one. */
export const AvatarEditorChangeNameLink: FC<{ className: string }> = ({ className }) => {
    const { canChangeName } = useUserDataSnapshot();

    if (!canChangeName) return null;

    return (
        <BaseButton className={className} onClick={() => DispatchUiEvent(new HelpNameChangeEvent(HelpNameChangeEvent.INIT))}>
            {localizeWithFallback('avatareditor.name.change', 'Change your name')}
        </BaseButton>
    );
};
