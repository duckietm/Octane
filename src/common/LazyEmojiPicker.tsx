import { type CSSProperties, type DetailedHTMLProps, type FC, type HTMLAttributes, lazy, Suspense, useCallback, useEffect, useRef } from 'react';

/**
 * The emoji picker, loaded on demand.
 *
 * `emoji-picker-element` keeps its emoji in IndexedDB rather than in memory, so the element
 * itself is ~12 kB and the set never enters a JS chunk. Its default data source is a jsDelivr
 * URL; a hotel serves itself, so `data-source` points at `public/emoji/data.json`, built by
 * `scripts/build-emoji-shortcodes.mjs`. Both that and `locale` are observed attributes, set
 * here declaratively so they are in place when the element connects — set as properties they
 * would arrive one tick late and the element would fetch the CDN copy first.
 *
 * The element is rendered directly, with no wrapper: it is the node `RoomWidgets.css`,
 * `HandheldChat.css` and `HandheldPlayerWidgets.css` select to give it the hotel's surface
 * and to bound its height, and a wrapper would take the height rules out of its containing block.
 */

// The host is a custom element, as in `common/native-text/NativeLabel.tsx`.
declare module 'react' {
    namespace JSX {
        interface IntrinsicElements {
            'emoji-picker': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
                'data-source'?: string;
                locale?: string;
            };
        }
    }
}

export interface EmojiPickerProps {
    locale?: string;
    onEmojiSelect?: (emoji: { native: string }) => void;
    /** Columns in the grid; the element's own default (8) when omitted. */
    perLine?: number;
    theme?: 'dark' | 'light';
}

const DATA_SOURCE = `${import.meta.env.BASE_URL}emoji/data.json`;

const PickerHost: FC<EmojiPickerProps> = (props) => {
    const { locale = 'en', onEmojiSelect = null, perLine = 0, theme = 'dark' } = props;
    const selectRef = useRef(onEmojiSelect);

    useEffect(() => {
        selectRef.current = onEmojiSelect;
    }, [onEmojiSelect]);

    const attachPicker = useCallback((node: HTMLElement | null) => {
        if (!node) return;

        // `detail.unicode` is the emoji as typed, with the chosen skin tone applied.
        const onEmojiClick = (event: Event) => {
            const native = (event as CustomEvent<{ unicode?: string }>).detail?.unicode;

            if (native) selectRef.current?.({ native });
        };

        node.addEventListener('emoji-click', onEmojiClick);

        return () => node.removeEventListener('emoji-click', onEmojiClick);
    }, []);

    return (
        <emoji-picker
            // `dark` / `light` is how the element is told which palette to use.
            className={theme === 'light' ? 'light' : 'dark'}
            data-source={DATA_SOURCE}
            locale={locale}
            ref={attachPicker}
            style={perLine > 0 ? ({ '--num-columns': perLine } as CSSProperties) : undefined}
        />
    );
};

const LazyPickerHost = lazy(async () => {
    // Registers <emoji-picker>; it has to be defined before the host renders one.
    await import('emoji-picker-element/picker');

    return { default: PickerHost };
});

export const LazyEmojiPicker: FC<EmojiPickerProps> = (props) => (
    <Suspense fallback={null}>
        <LazyPickerHost {...props} />
    </Suspense>
);
