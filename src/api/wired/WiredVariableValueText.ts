import type { IWiredVariableData } from '@octane/renderer';
import { localizeWithFallback } from '../utils/localizeWithFallback';
import { WIRED_VARIABLE_TYPE_INTERNAL } from './WiredVariableCatalog';

/** AIR's type of a variable computed from a property of the furni (`~recolorable_furni.color.rgb`). */
const VARIABLE_TYPE_SMART = 3;
const INT_MIN = -2147483648;
const INT_MAX = 2147483647;

/** How a value is drawn: `packed` shows only its parts, `hidden` is a value AIR does not show, `blank` is a variable without one. */
export type WiredVariableValueKind = 'plain' | 'connected' | 'packed' | 'hidden' | 'blank';

export interface WiredVariableValueText {
    kind: WiredVariableValueKind;
    text: string;
    tooltip: string;
}

type TextVariable = Pick<IWiredVariableData, 'variableName' | 'variableType' | 'hasValue' | 'textConnector' | 'textConnectorFallback'>;

const signedByte = (value: number): number => (value << 24) >> 24;

/** AIR Util.getPackedVariableText: the parts of a value that holds several others at once, or null. */
export const wiredPackedVariableText = (variable: TextVariable, value: number): string | null => {
    if (!variable.textConnector) return null;

    const name = variable.variableName.replace(/^[@~]/, '');

    if (variable.variableType === WIRED_VARIABLE_TYPE_INTERNAL) {
        if (name === 'position' && value >= 0 && value <= 0xffff) return `x: ${value >> 8}, y: ${value & 0xff}`;
        if (name === 'projectile.animation.position' && value >= 0 && value <= 0xffff) return `x: ${signedByte(value >> 8)}, y: ${signedByte(value)}`;
        if (name === 'occupation' && value >= 0 && value <= 0xffffff) return `x: ${value >> 16}, y: ${(value >> 8) & 0xff}, r: ${value & 0xff}`;
    }

    if (variable.variableType === VARIABLE_TYPE_SMART) {
        if (name === 'recolorable_furni.color.rgb') return `#${(value & 0xffffff).toString(16).toUpperCase().padStart(6, '0')}`;
        if (name === 'recolorable_furni.color.hsl') return `hsl(${value >> 16},${(value >> 8) & 0xff},${value & 0xff})`;
    }

    return null;
};

/** The text a value is connected to, or the connector's fallback; null without either. */
const connectedText = (variable: TextVariable, value: number): string | null => {
    if (!variable.textConnector) return null;

    return variable.textConnector.find((entry) => entry.key === value)?.value ?? variable.textConnectorFallback ?? null;
};

/** One variable's value as AIR's value cells write it: blank, "Hidden", its parts, `5 (Gold)` or the number. */
export const wiredVariableValueText = (variable: TextVariable | null, value: number | null | undefined): WiredVariableValueText => {
    if (value === null || value === undefined || variable?.hasValue === false) return { kind: 'blank', text: '', tooltip: '' };

    if (value === INT_MIN || value === INT_MAX)
        return {
            kind: 'hidden',
            text: localizeWithFallback('wiredmenu.inspection.flash_restriction.text', 'Hidden'),
            tooltip: localizeWithFallback('wiredmenu.inspection.flash_restriction.desc', 'The classic client can not inspect this value, it is too large')
        };

    const packed = variable ? wiredPackedVariableText(variable, value) : null;

    if (packed !== null)
        return {
            kind: 'packed',
            text: packed,
            tooltip: `${packed}\n${localizeWithFallback(
                'wiredmenu.inspection.packed_variable.desc',
                'This is a packed variable that lets you read and write\nseveral other variables at once'
            )}`
        };

    const connected = variable ? connectedText(variable, value) : null;
    const text = connected ? `${value} (${connected})` : String(value);

    return { kind: connected ? 'connected' : 'plain', text, tooltip: text };
};

/**
 * A typed variable value as AIR's Util.getIntFromString reads it: `0b` binary, `0x` hexadecimal, otherwise the text must
 * be a number as a whole. NaN when it is none (the edit is then dropped). Held inside the int32 range the server stores.
 */
export const parseWiredVariableValue = (raw: string): number => {
    const text = (raw ?? '').trim();
    const radix = /^0b/i.test(text) ? 2 : /^0x/i.test(text) ? 16 : 10;
    const parsed = radix === 10 ? Number(text) : Number.parseInt(text.slice(2), radix);

    if (Number.isNaN(parsed)) return Number.NaN;

    return Math.min(INT_MAX, Math.max(INT_MIN, Math.trunc(parsed)));
};
