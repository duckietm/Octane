import { type FC, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { localizeWithFallback } from '../../../../api/utils/localizeWithFallback';
import { classNames } from '../../../../layout';
import { useRoomZoomIndicatorStore } from '../../../../state/roomZoomIndicatorStore';
import '../../../../css/room/RoomZoomIndicator.css';

/** How long "100%" stays after the zoom is back, before it fades. */
export const ROOM_ZOOM_INDICATOR_HOLD_MS = 1000;

/** The fade itself; matches the transition of `.octane-room-zoom-indicator`. */
export const ROOM_ZOOM_INDICATOR_FADE_MS = 400;

const isFullSize = (scale: number) => Math.abs(scale - 1) < 0.001;

/**
 * At the top centre of the screen: the room's zoom while it is not 100%. It is portalled to the body, so it never
 * takes room in (or shifts) the purse or any other layout. When the zoom comes back to 100% it shows that for a second
 * and fades out; leaving the room hides it at once.
 */
export const RoomZoomIndicatorView: FC = () => {
    const scale = useRoomZoomIndicatorStore((state) => state.scale);
    const [shownScale, setShownScale] = useState<number | null>(null);
    const [isFading, setIsFading] = useState(false);

    useEffect(() => {
        setIsFading(false);

        if (scale === null) {
            setShownScale(null);
            return;
        }

        if (!isFullSize(scale)) {
            setShownScale(scale);
            return;
        }

        // Back at 100%: only an indicator already on screen says so before it goes.
        setShownScale((previous) => (previous === null ? null : 1));

        const fade = window.setTimeout(() => setIsFading(true), ROOM_ZOOM_INDICATOR_HOLD_MS);
        const hide = window.setTimeout(() => {
            setShownScale(null);
            setIsFading(false);
        }, ROOM_ZOOM_INDICATOR_HOLD_MS + ROOM_ZOOM_INDICATOR_FADE_MS);

        return () => {
            window.clearTimeout(fade);
            window.clearTimeout(hide);
        };
    }, [scale]);

    if (shownScale === null) return null;

    const percent = `${Math.round(shownScale * 100)}%`;

    return createPortal(
        <div className={classNames('octane-room-zoom-indicator', isFading && 'is-fading')} role="status">
            {localizeWithFallback('room.zoom.indicator', 'Zoom %zoom_level%', ['zoom_level'], [percent])}
        </div>,
        document.body
    );
};
