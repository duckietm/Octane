// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cachedChatStyle, chatStyleKey, clearChatStyleCache } from './chatNativeStyleCache';

const bubble = (container: string, bubbleClass: string, style = '--chat-text-size: 12px') => {
    const root = document.createElement('div');
    root.innerHTML = `<div class="bubble-container ${container}" style="${style}"><div class="chat-bubble ${bubbleClass}"><div class="chat-content"><span class="message">hi</span></div></div></div>`;
    document.body.appendChild(root);

    return root.querySelector('.message');
};

afterEach(() => {
    clearChatStyleCache();
    document.body.innerHTML = '';
});

describe('chatNativeStyleCache', () => {
    it('reads a look once, wherever its bubbles stand and whether they show yet', () => {
        const read = vi.fn(() => 'font');
        const first = bubble('invisible', 'bubble-3 type-0', '--chat-text-size: 12px');
        const second = bubble('visible', 'bubble-3 type-0', '--chat-text-size: 12px; left: 40px; top: 90px');

        expect(cachedChatStyle('font', first, read)).toBe('font');
        expect(cachedChatStyle('font', second, read)).toBe('font');
        expect(read).toHaveBeenCalledTimes(1);
    });

    it('reads again for another bubble style, chat type or text size', () => {
        const read = vi.fn(() => 'font');

        cachedChatStyle('font', bubble('', 'bubble-3 type-0'), read);
        cachedChatStyle('font', bubble('', 'bubble-4 type-0'), read);
        cachedChatStyle('font', bubble('', 'bubble-3 type-2'), read);
        cachedChatStyle('font', bubble('', 'bubble-3 type-0', '--chat-text-size: 16px'), read);

        expect(read).toHaveBeenCalledTimes(4);
    });

    it('keeps different reads of one element apart', () => {
        const element = bubble('', 'bubble-3');

        expect(cachedChatStyle('font', element, () => 'font')).toBe('font');
        expect(cachedChatStyle('wrap', element, () => 200)).toBe(200);
    });

    it('never caches an element outside a bubble', () => {
        const loose = document.createElement('span');
        const read = vi.fn(() => 'font');

        document.body.appendChild(loose);
        cachedChatStyle('font', loose, read);
        cachedChatStyle('font', loose, read);

        expect(chatStyleKey(loose)).toBeNull();
        expect(read).toHaveBeenCalledTimes(2);
    });
});
