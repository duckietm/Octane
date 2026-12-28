import { createContext } from 'react';

/**
 * The look of the window around a label. A label is drawn in the colour its CSS had when it was measured, so a window
 * that changes its look while it is open names the look here and its labels are drawn again.
 */
export const NativeTextSkinContext = createContext('');
