import { OctaneLogger } from '@octane/renderer';
import { type FC, useEffect, useRef } from 'react';
import { createHotelChristmasScene, type IHotelChristmasScene } from '../../api/hotel-view/HotelChristmasScene';

export interface HotelViewChristmasViewProps {
    className?: string;
}

/** The id HotelViewChristmas.css puts on the scene's artwork as `filter: url(#...)`. */
export const HOTEL_VIEW_SNOW_CAP_FILTER_ID = 'octane-hotelview-snowcap';

const prefersReducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Snow on every top surface of a picture (roofs, ledges, the tops of trees): the pixels whose pixel 3 px higher is
 * see-through are painted, the top two rows white and the third pale blue. It works on the picture's own alpha in the
 * browser's filter pipeline, so it follows any artwork a hotel uses and never needs to read the image's pixels.
 */
const SnowCapFilter: FC = () => (
    <svg aria-hidden="true" className="hotelview-christmas__filters" focusable="false" height="0" width="0">
        <filter colorInterpolationFilters="sRGB" height="100%" id={HOTEL_VIEW_SNOW_CAP_FILTER_ID} width="100%" x="0" y="0">
            {/* The picture's shape: every pixel more than a tenth opaque counts (some hotel art is half see-through). */}
            <feComponentTransfer in="SourceAlpha" result="solid">
                <feFuncA tableValues="0 1 1 1 1 1 1 1 1 1" type="discrete" />
            </feComponentTransfer>
            <feOffset dy="2" in="solid" result="belowTwo" />
            <feOffset dy="3" in="solid" result="belowThree" />
            <feComposite in="solid" in2="belowTwo" operator="out" result="capTop" />
            <feComposite in="solid" in2="belowThree" operator="out" result="cap" />
            <feFlood floodColor="#cfe3f6" result="shadeColor" />
            <feComposite in="shadeColor" in2="cap" operator="in" result="shade" />
            <feFlood floodColor="#ffffff" result="snowColor" />
            <feComposite in="snowColor" in2="capTop" operator="in" result="snow" />
            <feMerge>
                <feMergeNode in="SourceGraphic" />
                <feMergeNode in="shade" />
                <feMergeNode in="snow" />
            </feMerge>
        </filter>
    </svg>
);

/**
 * The hotel view's Christmas decoration (the scene editor's "Christmas decoration" switch): a see-through PixiJS layer of
 * pixel snow, a string of lights with icicles, a snow drift and a passing sleigh over the scene, and snow caps on the
 * scene's artwork (HotelViewChristmas.css applies the filter while this view is mounted). It takes no clicks. Without
 * PixiJS (no WebGL, tests) the layer stays empty and only the snow caps show.
 */
export const HotelViewChristmasView: FC<HotelViewChristmasViewProps> = ({ className = '' }) => {
    const hostRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const host = hostRef.current;

        if (!host) return;

        let disposed = false;
        let scene: IHotelChristmasScene | null = null;

        createHotelChristmasScene(host, prefersReducedMotion())
            .then((created) => {
                if (disposed) created.destroy();
                else scene = created;
            })
            .catch((error: unknown) => {
                if (!disposed) OctaneLogger.warn('HotelViewChristmasView', 'Christmas decoration unavailable', error);
            });

        return () => {
            disposed = true;
            scene?.destroy();
            scene = null;
        };
    }, []);

    return (
        <>
            <SnowCapFilter />
            <div ref={hostRef} aria-hidden="true" className={`hotelview-christmas ${className}`.trim()} data-testid="hotelview-christmas" />
        </>
    );
};
