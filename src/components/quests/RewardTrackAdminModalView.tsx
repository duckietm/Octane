import type { FC, MouseEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BaseButton } from '../../common/BaseButton';

/** A window of its own for the editor's forms, over the Reward Track window, closed by the X or a click outside. */
export const RewardTrackAdminModalView: FC<{ title: ReactNode; width?: number; onClose: () => void; children?: ReactNode }> = ({
    title,
    width = 560,
    onClose,
    children = null
}) => {
    const onCloseMouseDown = (event: MouseEvent<HTMLElement>) => {
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
    };

    return createPortal(
        // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: the backdrop: a click outside the window closes it, as its close button does
        <div className="octane-reward-track-admin-overlay" onClick={onClose} data-testid="rt-admin-modal">
            {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: only keeps a click inside the window from reaching the backdrop */}
            <div className="octane-reward-track-admin-modal" style={{ width }} onClick={(event) => event.stopPropagation()}>
                <div className="octane-reward-track-admin-modal-head">
                    <span className="octane-reward-track-admin-modal-title">{title}</span>
                    <BaseButton aria-label="close" className="octane-card-close-button" onClick={onClose} onMouseDownCapture={onCloseMouseDown} />
                </div>
                <div className="octane-reward-track-admin-modal-body octane-reward-track-admin">{children}</div>
            </div>
        </div>,
        document.body
    );
};
