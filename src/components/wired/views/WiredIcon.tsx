import type { FC, ImgHTMLAttributes } from 'react';
import { useWiredSkin } from './WiredSkinContext';
import { wiredThemeIcon } from './WiredThemeIcons';

/** An icon of the wired editor, in the set of the window's theme. */
export const WiredIcon: FC<ImgHTMLAttributes<HTMLImageElement> & { src: string }> = ({ src, alt = '', ...rest }) => {
    const skin = useWiredSkin();

    return <img alt={alt} src={wiredThemeIcon(skin, src)} {...rest} />;
};
