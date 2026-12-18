import { FC } from 'react';
import { WIRED_UI_TYPE, wiredUIDialogLook } from '../../../../api/wired/WiredUI';

/** The header icons of the Wired UI windows (AIR dialog_icons_information / _warning / _confirmation / _keyboard), drawn as SVG. */
export const WiredUIDialogIcon: FC<{ type: number; className?: string }> = ({ type, className = '' }) => {
    const kind = type === WIRED_UI_TYPE.KEYBOARD ? 'keyboard' : wiredUIDialogLook(type).icon;

    return (
        <svg aria-hidden="true" className={`octane-wired-ui-icon is-${kind} ${className}`.trim()} viewBox="0 0 24 24">
            {kind === 'keyboard' ? (
                <>
                    <rect x="2" y="6" width="20" height="12" rx="2" />
                    <path d="M5 10h2M9 10h2M13 10h2M17 10h2M7 14h10" />
                </>
            ) : (
                <>
                    <circle cx="12" cy="12" r="10" />
                    {kind === 'information' && <path d="M12 10.5v6M12 7v.5" />}
                    {kind === 'warning' && <path d="M12 6.5v7M12 16.5v.5" />}
                    {kind === 'confirmation' && <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17v.5" />}
                </>
            )}
        </svg>
    );
};
