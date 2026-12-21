import { type FC, useLayoutEffect, useRef, useState } from 'react';

export interface LayoutChatStyleImageViewProps {
    styleId: number | string;
    className?: string;
    /** The big preview: the bubble picture at twice its size. Without it the picture is fitted into the 41 x 25 tile. */
    large?: boolean;
}

/** The address inside a computed `border-image-source` (`url("...")`), or '' when the style has none. */
export const chatStylePictureUrl = (borderImageSource: string | null | undefined): string => {
    const match = /^url\((['"]?)(.+?)\1\)$/.exec((borderImageSource ?? '').trim());

    return match ? match[2] : '';
};

const LARGE_SCALE = 2;
const TILE_WIDTH = 41;
const TILE_HEIGHT = 25;

/**
 * The size a bubble picture is drawn at: twice its own size in the big preview, else its own size or, when that is
 * bigger than the tile, the biggest size of the same shape that fits the tile.
 */
export const chatStylePictureSize = (width: number, height: number, large: boolean): { width: number; height: number; exact: boolean } => {
    if (large) return { width: width * LARGE_SCALE, height: height * LARGE_SCALE, exact: true };

    const fit = Math.min(1, TILE_WIDTH / width, TILE_HEIGHT / height);

    return { width: Math.max(1, Math.round(width * fit)), height: Math.max(1, Math.round(height * fit)), exact: fit === 1 };
};

/**
 * A chat bubble style: the style's own bubble picture, as one image. AIR uses the same picture (chatStyleLibrary
 * style preview) for chat_style catalog products, the purchase confirmation and recycler rewards.
 *
 * A bubble is nine pieces of that picture. Squeezed into a tile or enlarged for the preview, the pieces showed
 * hairlines where they meet (on a half pixel, or a zoomed screen); one picture cannot. The nine-piece bubble stays in
 * the page, unseen, as the place the picture's address is read from, and is what shows where a style has no picture.
 */
export const LayoutChatStyleImageView: FC<LayoutChatStyleImageViewProps> = (props) => {
    const { styleId = 0, className = '', large = false } = props;
    const id = Number(styleId);
    const valid = Number.isFinite(id) && id >= 0;
    const bubbleRef = useRef<HTMLSpanElement>(null);
    const [picture, setPicture] = useState('');
    const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);

    // The picture is whatever the chat stylesheet gives this style, so a new style needs nothing here.
    useLayoutEffect(() => {
        setNatural(null);

        if (!valid || !bubbleRef.current) {
            setPicture('');
            return;
        }

        setPicture(chatStylePictureUrl(window.getComputedStyle(bubbleRef.current).borderImageSource));
    }, [valid, id]);

    if (!valid) return null;

    const size = natural ? chatStylePictureSize(natural.width, natural.height, large) : null;

    return (
        <span
            aria-hidden="true"
            className={`octane-chat-style-image bubble-container ${picture ? 'is-picture' : ''} ${picture && large ? 'is-large' : ''} ${className}`
                .replace(/\s+/g, ' ')
                .trim()}
            data-style-id={id}
        >
            <span ref={bubbleRef} className={`chat-bubble bubble-${id}`} />
            {!!picture && (
                <img
                    alt=""
                    className="octane-chat-style-picture"
                    draggable={false}
                    src={picture}
                    style={size ? { width: size.width, height: size.height, imageRendering: size.exact ? undefined : 'auto' } : { visibility: 'hidden' }}
                    onLoad={(event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
                />
            )}
        </span>
    );
};
