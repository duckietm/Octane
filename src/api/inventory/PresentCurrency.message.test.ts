import { beforeEach, describe, expect, it, vi } from 'vitest';

const texts = vi.hoisted(() => ({ map: {} as Record<string, string> }));

vi.mock('../utils/LocalizeText', () => ({
    LocalizeText: (key: string, parameters: string[] = [], values: string[] = []) =>
        (parameters ?? []).reduce((text, parameter, index) => text.replace(`%${parameter}%`, values[index]), texts.map[key] ?? key)
}));

import { getPresentOpenedMessage } from './PresentCurrency';

describe('the line of an opened present', () => {
    beforeEach(() => {
        texts.map = {
            'widget.furni.present.message_opened': 'You find a %product%!',
            'widget.furni.present.spaces.message_opened': 'A %product%, see your stuff.'
        };
    });

    it('names the product in the sentence', () => {
        expect(getPresentOpenedMessage('s', 'Throne', false)).toEqual({ message: 'You find a Throne!', name: null });
        expect(getPresentOpenedMessage('i', 'Wallpaper', true)).toEqual({ message: 'A Wallpaper, see your stuff.', name: null });
    });

    it('only names what went to the account', () => {
        expect(getPresentOpenedMessage('c', '500 Credits', false)).toEqual({ message: '500 Credits', name: null });
    });

    it('keeps the name on its own line for a text without %product%', () => {
        texts.map['widget.furni.present.message_opened'] = 'You found:';
        expect(getPresentOpenedMessage('s', 'Throne', false)).toEqual({ message: 'You found:', name: 'Throne' });
    });

    it('never shows a raw key or placeholder', () => {
        texts.map = {};
        expect(getPresentOpenedMessage('s', 'Throne', false).message).toBe('You open the gift and find: Throne!');
    });
});
