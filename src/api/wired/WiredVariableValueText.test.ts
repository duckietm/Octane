import { describe, expect, it, vi } from 'vitest';

vi.mock('../utils/localizeWithFallback', () => ({ localizeWithFallback: (_key: string, fallback: string) => fallback }));

import { parseWiredVariableValue, wiredVariableValueText } from './WiredVariableValueText';

const variable = (overrides: object = {}) => ({
    variableName: 'medal',
    variableType: 0,
    hasValue: true,
    textConnector: null as { key: number; value: string }[] | null,
    textConnectorFallback: null as string | null,
    ...overrides
});

describe('wiredVariableValueText', () => {
    it('shows the connected text after the number, or the fallback', () => {
        const medal = variable({ textConnector: [{ key: 5, value: 'Gold' }], textConnectorFallback: 'Other' });

        expect(wiredVariableValueText(medal, 5)).toMatchObject({ kind: 'connected', text: '5 (Gold)' });
        expect(wiredVariableValueText(medal, 6).text).toBe('6 (Other)');
        expect(wiredVariableValueText(variable(), 6)).toMatchObject({ kind: 'plain', text: '6' });
    });

    it('leaves a variable without a value blank and hides the edges of the int range', () => {
        expect(wiredVariableValueText(variable({ hasValue: false }), 0)).toMatchObject({ kind: 'blank', text: '' });
        expect(wiredVariableValueText(variable(), null).text).toBe('');
        expect(wiredVariableValueText(variable(), 2147483647)).toMatchObject({ kind: 'hidden', text: 'Hidden' });
        expect(wiredVariableValueText(variable(), -2147483648).kind).toBe('hidden');
    });

    it('takes a packed value apart', () => {
        const packed = (variableName: string, variableType = 1) => variable({ variableName, variableType, textConnector: [] });

        expect(wiredVariableValueText(packed('@position'), (14 << 8) | 22)).toMatchObject({ kind: 'packed', text: 'x: 14, y: 22' });
        expect(wiredVariableValueText(packed('@occupation'), (3 << 16) | (4 << 8) | 2).text).toBe('x: 3, y: 4, r: 2');
        expect(wiredVariableValueText(packed('@projectile.animation.position'), 0xff02).text).toBe('x: -1, y: 2');
        expect(wiredVariableValueText(packed('~recolorable_furni.color.rgb', 3), 0x00ab12).text).toBe('#00AB12');
        expect(wiredVariableValueText(packed('~recolorable_furni.color.hsl', 3), (120 << 16) | (50 << 8) | 40).text).toBe('hsl(120,50,40)');
        expect(wiredVariableValueText(packed('@position'), 70000).text).toBe('70000');
        expect(wiredVariableValueText(variable({ variableName: '@position', variableType: 1 }), 10).kind).toBe('plain');
    });
});

describe('parseWiredVariableValue', () => {
    it('reads decimal, binary and hexadecimal text', () => {
        expect(parseWiredVariableValue(' 12 ')).toBe(12);
        expect(parseWiredVariableValue('-3.9')).toBe(-3);
        expect(parseWiredVariableValue('0x10')).toBe(16);
        expect(parseWiredVariableValue('0b101')).toBe(5);
    });

    it('refuses text that is no number as a whole and keeps the int range', () => {
        expect(parseWiredVariableValue('12abc')).toBeNaN();
        expect(parseWiredVariableValue('0xzz')).toBeNaN();
        expect(parseWiredVariableValue('99999999999')).toBe(2147483647);
    });
});
