/** The longest text a hex colour field takes: `#RRGGBB`. */
export const HEX_COLOR_MAX_LENGTH = 7;

const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

/** The colour a typed text names (`#RRGGBB`, the `#` optional), or null while it is not a whole colour yet. */
export const parseHexColor = (text: string): number | null => {
    const match = HEX_COLOR.exec((text ?? '').trim());

    return match ? Number.parseInt(match[1], 16) : null;
};

/** A colour as the hex colour field shows it: `#RRGGBB`. */
export const formatHexColor = (color: number): string => `#${((color ?? 0) & 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`;
