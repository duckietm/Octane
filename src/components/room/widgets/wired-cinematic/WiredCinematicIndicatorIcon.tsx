import { FC } from 'react';

export interface WiredCinematicBarsProps {
    /** The bars are in (they slide in and out over 350 ms). */
    active: boolean;
    indicator: string;
    skipLabel: string;
    skipAllowed: boolean;
    onSkip: () => void;
}

/** The "WIRED-CAMERA" sign: a small camera whose lens blinks (AIR cinematic_camera_indicator, 150 ms a frame), drawn in CSS. */
export const WiredCinematicIndicatorIcon: FC = () => (
    <span aria-hidden="true" className="octane-wired-cinematic__icon">
        <span className="octane-wired-cinematic__icon-reel" />
        <span className="octane-wired-cinematic__icon-body" />
        <span className="octane-wired-cinematic__icon-lens" />
    </span>
);
