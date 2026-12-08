import { describe, expect, it } from 'vitest';
import { insertWiredText, WIRED_EDITOR_COLORS, wrapWiredSelection } from './WiredMessageEditor';

describe('the wired message editor actions', () => {
    it('wraps the selected words in a tag and keeps them selected', () => {
        expect(wrapWiredSelection('hello world', 6, 11, 'b')).toEqual({ text: 'hello [b]world[/b]', selectionStart: 9, selectionEnd: 14 });
    });

    it('puts the caret between the tags when nothing is selected', () => {
        expect(wrapWiredSelection('hi', 2, 2, 'red')).toEqual({ text: 'hi[red][/red]', selectionStart: 7, selectionEnd: 7 });
    });

    it('takes a selection made backwards or past the end', () => {
        expect(wrapWiredSelection('abc', 9, 1, 'i')?.text).toBe('a[i]bc[/i]');
    });

    it('leaves the text alone when the result would not fit', () => {
        expect(wrapWiredSelection('abcdef', 0, 6, 'u', (text) => text.length <= 10)).toBeNull();
        expect(insertWiredText('abcdef', 6, 6, '$(name)', (text) => text.length <= 10)).toBeNull();
    });

    it('inserts a marker or placeholder over the selection, the caret after it', () => {
        expect(insertWiredText('one two', 4, 7, '$(score)')).toEqual({ text: 'one $(score)', selectionStart: 12, selectionEnd: 12 });
        expect(insertWiredText('name value', 4, 4, '[a]')).toEqual({ text: 'name[a] value', selectionStart: 7, selectionEnd: 7 });
    });

    it('offers the eight official colours', () => {
        expect(WIRED_EDITOR_COLORS.map((entry) => entry.tag)).toEqual(['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink']);
        expect(WIRED_EDITOR_COLORS.every((entry) => /^#[0-9a-f]{6}$/.test(entry.color))).toBe(true);
    });
});
