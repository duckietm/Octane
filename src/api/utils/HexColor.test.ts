import { describe, expect, it } from 'vitest';
import { formatHexColor, parseHexColor } from './HexColor';

describe('the hex colour field helpers', () => {
    it('reads a whole colour, with or without the hash and in either case', () => {
        expect(parseHexColor('#74F5F5')).toBe(0x74f5f5);
        expect(parseHexColor('0053f7')).toBe(0x0053f7);
        expect(parseHexColor(' #000000 ')).toBe(0);
    });

    it('refuses a text that is not a whole colour', () => {
        for (const text of ['', '#', '#fff', '#12345', '#1234567', '#12345g', 'red', '#12 456']) expect(parseHexColor(text)).toBeNull();
    });

    it('writes a colour as #RRGGBB', () => {
        expect(formatHexColor(0x0053f7)).toBe('#0053F7');
        expect(formatHexColor(0)).toBe('#000000');
        expect(formatHexColor(0xff123456)).toBe('#123456');
    });
});
