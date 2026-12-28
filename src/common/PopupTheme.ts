import { type CSSProperties, createContext, useContext } from 'react';

export interface PopupTheme {
    className: string;
    style: CSSProperties;
}

/**
 * The colours of the window a list belongs to. Lists open in the body, outside the window's own stylesheet scope, so
 * a coloured window hands its class and variables on through this; null keeps the light look.
 */
export const PopupThemeContext = createContext<PopupTheme | null>(null);

/** The class and style for a portalled popup: its own, with those of the window around it. */
export const usePopupTheme = (className: string, style?: CSSProperties): PopupTheme => {
    const theme = useContext(PopupThemeContext);

    return theme
        ? { className: `${className} octane-popup--themed ${theme.className}`, style: { ...theme.style, ...style } }
        : { className, style: style ?? {} };
};
