import { FC, useLayoutEffect, useRef, useState } from 'react';

export interface LayoutChatStyleImageViewProps {
    styleId: number | string;
    className?: string;
    /**
     * The big preview: the style's own bubble picture, drawn at twice its size as one image. A bubble is nine pieces
     * of that picture; enlarged as a whole they show hairlines where the pieces meet (on a half pixel, or a zoomed
     * screen), one picture cannot.
     */
    large?: boolean;
}

/** The address inside a computed `border-image-source` (`url("...")`), or '' when the style has none. */
export const chatStylePictureUrl = (borderImageSource: string | null | undefined): string => {
    const match = /^url\((['"]?)(.+?)\1\)$/.exec((borderImageSource ?? '').trim());

    return match ? match[2] : '';
};

const LARGE_SCALE = 2;

/**
 * A chat bubble style drawn as the chat-style selector draws it: an empty bubble of that
 * style. AIR uses the same picture (chatStyleLibrary style preview) for chat_style catalog
 * products, the purchase confirmation and recycler rewards.
 */
export const LayoutChatStyleImageView: FC<LayoutChatStyleImageViewProps> = (props) => {
    const { styleId = 0, className = '', large = false } = props;
    const id = Number(styleId);
    const valid = Number.isFinite(id) && id >= 0;
    const bubbleRef = useRef<HTMLSpanElement>(null);
    const [picture, setPicture] = useState('');
    const [size, setSize] = useState<{ width: number; height: number } | null>(null);

    // The picture is whatever the chat stylesheet gives this style, so a new style needs nothing here.
    useLayoutEffect(() => {
        setSize(null);

        if (!large || !valid || !bubbleRef.current) {
            setPicture('');
            return;
        }

        setPicture(chatStylePictureUrl(window.getComputedStyle(bubbleRef.current).borderImageSource));
    }, [large, valid, id]);

    if (!valid) return null;

    return (
        <span
            aria-hidden="true"
            className={`octane-chat-style-image bubble-container ${large && picture ? 'is-large' : ''} ${className}`.trim()}
            data-style-id={id}
        >
            <span ref={bubbleRef} className={`chat-bubble bubble-${id}`} />
            {large && !!picture && (
                <img
                    alt=""
                    className="octane-chat-style-picture"
                    draggable={false}
                    src={picture}
                    style={size ? { width: size.width * LARGE_SCALE, height: size.height * LARGE_SCALE } : { visibility: 'hidden' }}
                    onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
                />
            )}
        </span>
    );
};
