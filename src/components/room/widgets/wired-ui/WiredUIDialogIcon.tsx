import type { FC } from 'react';
import { WIRED_UI_TYPE, wiredUIDialogLook } from '../../../../api/wired/WiredUI';
import confirmationIcon from '../../../../assets/images/wired/ui/confirmation.png';
import informationIcon from '../../../../assets/images/wired/ui/information.png';
import keyboardIcon from '../../../../assets/images/wired/ui/keyboard.png';
import warningIcon from '../../../../assets/images/wired/ui/warning.png';

/** AIR's dialog_icons_information / _warning / _confirmation and wired_keyboard header icons. */
const ICONS: Record<string, string> = {
    information: informationIcon,
    warning: warningIcon,
    confirmation: confirmationIcon,
    keyboard: keyboardIcon
};

/** The header icon of a Wired UI window. */
export const WiredUIDialogIcon: FC<{ type: number; className?: string }> = ({ type, className = '' }) => {
    const kind = type === WIRED_UI_TYPE.KEYBOARD ? 'keyboard' : wiredUIDialogLook(type).icon;

    return (
        <img
            alt=""
            aria-hidden="true"
            className={`octane-wired-ui-icon is-${kind} ${className}`.trim()}
            draggable={false}
            src={ICONS[kind] ?? informationIcon}
        />
    );
};
