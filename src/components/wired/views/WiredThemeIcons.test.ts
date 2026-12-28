import { describe, expect, it } from 'vitest';
import { WIRED_THEME_NAMES } from '../../../api/wired/WiredThemes';
import delayPrecise from '../../../assets/images/wired/delay/delay_precise.png';
import sourceFurni from '../../../assets/images/wired/source_furni.png';
import { wiredThemeIcon } from './WiredThemeIcons';

describe('the icon sets of the wired themes', () => {
    it('uses the theme set, else the dark or light one', () => {
        expect(wiredThemeIcon('forest', delayPrecise)).toContain('themes/forest/icons/delay_precise');
        expect(wiredThemeIcon('holidays', delayPrecise)).toContain('themes/midnight/icons/delay_precise');
        expect(wiredThemeIcon('forest', sourceFurni)).toContain('themes/dark/icons/icon_source_furni');
        expect(wiredThemeIcon('rose', sourceFurni)).toContain('themes/light/icons/icon_source_furni');
    });

    it('leaves the Light and Volter looks and unknown pictures alone', () => {
        expect(wiredThemeIcon('illumina', delayPrecise)).toBe(delayPrecise);
        expect(wiredThemeIcon('volter', delayPrecise)).toBe(delayPrecise);
        for (const theme of WIRED_THEME_NAMES) expect(wiredThemeIcon(theme, 'badge.gif')).toBe('badge.gif');
    });
});
