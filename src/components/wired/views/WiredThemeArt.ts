import type { WiredStyleSkin } from '../../../api';
import crimsonLeft from '../../../assets/images/wired/themes/crimson/bg-left.png';
import crimsonRight from '../../../assets/images/wired/themes/crimson/bg-right.png';
import darkLeft from '../../../assets/images/wired/themes/dark/bg-left.png';
import darkRight from '../../../assets/images/wired/themes/dark/bg-right.png';
import forestLeft from '../../../assets/images/wired/themes/forest/bg-left.png';
import forestRight from '../../../assets/images/wired/themes/forest/bg-right.png';
import frostLeft from '../../../assets/images/wired/themes/frost/bg-left.png';
import frostRight from '../../../assets/images/wired/themes/frost/bg-right.png';
import midnightLeft from '../../../assets/images/wired/themes/midnight/bg-left.png';
import midnightRight from '../../../assets/images/wired/themes/midnight/bg-right.png';
import roseLeft from '../../../assets/images/wired/themes/rose/bg-left.png';
import roseRight from '../../../assets/images/wired/themes/rose/bg-right.png';
import twilightLeft from '../../../assets/images/wired/themes/twilight/bg-left.png';
import twilightRight from '../../../assets/images/wired/themes/twilight/bg-right.png';

/** The header art of the themes; the holidays draw their own scene. */
export const WIRED_THEME_ART: Partial<Record<WiredStyleSkin, { left: string; right: string }>> = {
    crimson: { left: crimsonLeft, right: crimsonRight },
    dark: { left: darkLeft, right: darkRight },
    forest: { left: forestLeft, right: forestRight },
    frost: { left: frostLeft, right: frostRight },
    midnight: { left: midnightLeft, right: midnightRight },
    rose: { left: roseLeft, right: roseRight },
    twilight: { left: twilightLeft, right: twilightRight }
};
