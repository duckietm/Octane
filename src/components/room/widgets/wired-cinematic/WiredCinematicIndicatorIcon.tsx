import type { FC } from 'react';

export interface WiredCinematicBarsProps {
    /** The bars are in (they slide in and out over 350 ms). */
    active: boolean;
    indicator: string;
    skipLabel: string;
    skipAllowed: boolean;
    onSkip: () => void;
}

/** The "WIRED-CAMERA" sign: AIR's cinematic_camera_indicator, 8 frames of 32x26 played at 150 ms a frame (CSS sprite steps). */
export const WiredCinematicIndicatorIcon: FC = () => <span aria-hidden="true" className="octane-wired-cinematic__icon" />;

/** AIR's cinematic_camera_skip icon in front of the skip label. */
export const WiredCinematicSkipIcon: FC = () => <span aria-hidden="true" className="octane-wired-cinematic__skip-icon" />;
