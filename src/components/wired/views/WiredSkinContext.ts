import { type CSSProperties, createContext, useContext } from 'react';
import { type WiredStyleSkin, wiredStyleClassName, wiredStyleVariables } from '../../../api/wired/WiredStyle';
import { isWiredTheme } from '../../../api/wired/WiredThemes';

/** The look of the wired window around a control; the plain light one outside it (wired tools, the phone editor). */
export const WiredSkinContext = createContext<WiredStyleSkin>('illumina');

export const useWiredSkin = (): WiredStyleSkin => useContext(WiredSkinContext);

/** The element a wired popup is portalled in: it wears the window's theme, since it sits outside the window. */
export const wiredPortalProps = (skin: WiredStyleSkin): { className: string; style?: CSSProperties } => {
    const className = 'octane-wired octane-wired__variable-picker-portal';

    return isWiredTheme(skin) ? { className: `${className} ${wiredStyleClassName(skin)}`, style: wiredStyleVariables(skin) as CSSProperties } : { className };
};
