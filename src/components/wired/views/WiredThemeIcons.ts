import type { WiredStyleSkin } from '../../../api/wired/WiredStyle';
import { isWiredTheme, WIRED_THEMES } from '../../../api/wired/WiredThemes';
import delayPrecise from '../../../assets/images/wired/delay/delay_precise.png';
import delayStandard from '../../../assets/images/wired/delay/delay_standard.png';
import move0 from '../../../assets/images/wired/move/move_0.png';
import move1 from '../../../assets/images/wired/move/move_1.png';
import move2 from '../../../assets/images/wired/move/move_2.png';
import move3 from '../../../assets/images/wired/move/move_3.png';
import move4 from '../../../assets/images/wired/move/move_4.png';
import move5 from '../../../assets/images/wired/move/move_5.png';
import move6 from '../../../assets/images/wired/move/move_6.png';
import move7 from '../../../assets/images/wired/move/move_7.png';
import moveDiag from '../../../assets/images/wired/move/move_diag.png';
import moveRnd from '../../../assets/images/wired/move/move_rnd.png';
import moveVrt from '../../../assets/images/wired/move/move_vrt.png';
import rotateCcw from '../../../assets/images/wired/move/rotate_ccw.png';
import rotateCw from '../../../assets/images/wired/move/rotate_cw.png';
import sourceFurni from '../../../assets/images/wired/source_furni.png';
import sourceUser from '../../../assets/images/wired/source_user.png';
import cancelSearch from '../../../assets/images/wired/var/ar_picker_cancel_search.png';
import iconContext from '../../../assets/images/wired/var/icon_source_context_clean.png';
import iconFurni from '../../../assets/images/wired/var/icon_source_furni.png';
import iconGlobal from '../../../assets/images/wired/var/icon_source_global.png';
import iconUser from '../../../assets/images/wired/var/icon_source_user.png';
import pickerAll from '../../../assets/images/wired/var/var_picker_all.png';
import pickerInternal from '../../../assets/images/wired/var/var_picker_internal.png';
import pickerRecent from '../../../assets/images/wired/var/var_picker_recent.png';
import pickerSearch from '../../../assets/images/wired/var/var_picker_search.png';
import pickerSmart from '../../../assets/images/wired/var/var_picker_smart.png';
import pickerUserMade from '../../../assets/images/wired/var/var_picker_usermade.png';

const THEME_ICONS = import.meta.glob('../../../assets/images/wired/themes/*/icons/*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** Our icon to its name in the official theme sets. */
const ICON_NAMES = new Map<string, string>([
    [delayPrecise, 'delay_precise'],
    [delayStandard, 'delay_standard'],
    [move0, 'move_0'],
    [move1, 'move_1'],
    [move2, 'move_2'],
    [move3, 'move_3'],
    [move4, 'move_4'],
    [move5, 'move_5'],
    [move6, 'move_6'],
    [move7, 'move_7'],
    [moveDiag, 'move_diag'],
    [moveRnd, 'move_rnd'],
    [moveVrt, 'move_vrt'],
    [rotateCcw, 'rotate_ccw'],
    [rotateCw, 'rotate_cw'],
    [sourceFurni, 'icon_source_furni'],
    [sourceUser, 'icon_source_users'],
    [iconContext, 'icon_source_context'],
    [iconFurni, 'icon_source_furni'],
    [iconGlobal, 'icon_source_global'],
    [iconUser, 'icon_source_users'],
    [cancelSearch, 'var_picker_cancel_search'],
    [pickerAll, 'var_picker_all'],
    [pickerInternal, 'var_picker_internal'],
    [pickerRecent, 'var_picker_recent'],
    [pickerSearch, 'var_picker_search'],
    [pickerSmart, 'var_picker_smart'],
    [pickerUserMade, 'var_picker_usermade']
]);

const themeIcon = (set: string, name: string): string | undefined => THEME_ICONS[`../../../assets/images/wired/themes/${set}/icons/${name}.png`];

/** Official resolveAssetFullName: the theme's own icon, else the dark or light set's, else the plain one. */
export const wiredThemeIcon = (skin: WiredStyleSkin, icon: string): string => {
    const name = isWiredTheme(skin) ? ICON_NAMES.get(icon) : undefined;

    if (!name || !isWiredTheme(skin)) return icon;

    return themeIcon(skin === 'holidays' ? 'midnight' : skin, name) ?? themeIcon(WIRED_THEMES[skin].dark ? 'dark' : 'light', name) ?? icon;
};
