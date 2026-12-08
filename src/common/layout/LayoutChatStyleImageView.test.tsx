/* @vitest-environment jsdom */

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chatStylePictureUrl, LayoutChatStyleImageView } from './LayoutChatStyleImageView';

describe('chatStylePictureUrl', () => {
    it('reads the address out of a computed border-image-source', () => {
        expect(chatStylePictureUrl('url("https://hotel.example/assets/bubble_1028.png")')).toBe('https://hotel.example/assets/bubble_1028.png');
        expect(chatStylePictureUrl("url('/assets/bubble_0.png')")).toBe('/assets/bubble_0.png');
        expect(chatStylePictureUrl(' url(data:image/png;base64,AAAA) ')).toBe('data:image/png;base64,AAAA');
    });

    it('is empty for a style without a picture', () => {
        expect(chatStylePictureUrl('none')).toBe('');
        expect(chatStylePictureUrl('')).toBe('');
        expect(chatStylePictureUrl(null)).toBe('');
        expect(chatStylePictureUrl('linear-gradient(red, blue)')).toBe('');
    });
});

describe('LayoutChatStyleImageView', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    const withPicture = (source: string) => {
        const real = window.getComputedStyle.bind(window);

        vi.spyOn(window, 'getComputedStyle').mockImplementation((element: Element, pseudo?: string | null) => {
            const style = real(element, pseudo);

            return element.classList.contains('chat-bubble') ? ({ ...style, borderImageSource: source } as CSSStyleDeclaration) : style;
        });
    };

    it('draws the small picture as an empty bubble of the style', () => {
        const { container } = render(<LayoutChatStyleImageView styleId="1028" />);

        expect(container.querySelector('.chat-bubble.bubble-1028')).not.toBeNull();
        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('.is-large')).toBeNull();
    });

    it('draws the big preview as the one bubble picture at twice its size', () => {
        withPicture('url("/assets/bubble_1028.png")');

        const { container } = render(<LayoutChatStyleImageView large styleId={1028} />);
        const picture = container.querySelector('img.octane-chat-style-picture') as HTMLImageElement;

        expect(container.querySelector('.octane-chat-style-image.is-large')).not.toBeNull();
        expect(picture.getAttribute('src')).toBe('/assets/bubble_1028.png');
        expect(picture.style.visibility).toBe('hidden');

        Object.defineProperty(picture, 'naturalWidth', { value: 47 });
        Object.defineProperty(picture, 'naturalHeight', { value: 32 });
        fireEvent.load(picture);

        expect(picture.style.width).toBe('94px');
        expect(picture.style.height).toBe('64px');
        expect(picture.style.visibility).toBe('');
    });

    it('keeps the bubble for a big preview whose style has no picture', () => {
        withPicture('none');

        const { container } = render(<LayoutChatStyleImageView large styleId={5} />);

        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('.is-large')).toBeNull();
        expect(container.querySelector('.chat-bubble.bubble-5')).not.toBeNull();
    });

    it('draws nothing for an id that is no style', () => {
        const { container } = render(<LayoutChatStyleImageView large styleId="abc" />);

        expect(container.firstChild).toBeNull();
    });
});
