import { type FC, useEffect, useRef, useState } from 'react';
import { localizeWithFallback } from '../api';
import { formatHexColor, HEX_COLOR_MAX_LENGTH, parseHexColor } from '../api/utils/HexColor';

export interface HexColorFieldProps {
    /** The colour the window holds, as 0xRRGGBB. */
    value: number;
    /** Called with each whole colour that is typed. */
    onChange: (color: number) => void;
    /** Told whether the text is a whole colour: the window keeps its apply button off while it is not. */
    onValidityChange?: (valid: boolean) => void;
    className?: string;
    labelClassName?: string;
    inputClassName?: string;
    swatchClassName?: string;
    /** Shows a swatch of the colour beside the field. */
    swatch?: boolean;
}

/**
 * The official "Hex color" field of the colour windows: a `#RRGGBB` text that follows the colour picked elsewhere in
 * the window, and sets it when a whole colour is typed. While it has the focus the text is the user's own; a colour
 * that is not whole yet changes nothing.
 */
export const HexColorField: FC<HexColorFieldProps> = (props) => {
    const { value, onChange, onValidityChange = null, className = '', labelClassName = '', inputClassName = '', swatchClassName = '', swatch = false } = props;
    const [text, setText] = useState(() => formatHexColor(value));
    const focused = useRef(false);
    const label = localizeWithFallback('widget.color.hex', 'Hex color');

    useEffect(() => {
        if (focused.current) return;

        setText(formatHexColor(value));
        onValidityChange?.(true);
    }, [value, onValidityChange]);

    const change = (next: string) => {
        const color = parseHexColor(next);

        setText(next);
        onValidityChange?.(color !== null);

        if (color !== null) onChange(color);
    };

    return (
        <label className={className}>
            <span className={labelClassName}>{label}</span>
            {swatch && <span aria-hidden="true" className={swatchClassName} style={{ backgroundColor: formatHexColor(value) }} />}
            <input
                aria-invalid={parseHexColor(text) === null}
                aria-label={label}
                autoCapitalize="characters"
                autoComplete="off"
                className={inputClassName}
                maxLength={HEX_COLOR_MAX_LENGTH}
                spellCheck={false}
                type="text"
                value={text}
                onBlur={() => {
                    focused.current = false;
                    setText(formatHexColor(value));
                    onValidityChange?.(true);
                }}
                onChange={(event) => change(event.target.value)}
                onFocus={() => (focused.current = true)}
            />
        </label>
    );
};
