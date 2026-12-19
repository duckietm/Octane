import type { FC } from 'react';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { type WiredCinematicBarsProps, WiredCinematicIndicatorIcon, WiredCinematicSkipIcon } from './WiredCinematicIndicatorIcon';

/**
 * The letterbox on a phone (HandheldWiredUI.css): the same 12 % bars, the sign as a glass chip below the notch and the
 * skip button a 44 px pill at the right of the top bar, clear of the purse. WiredCinematicView keeps the state.
 */
export const HandheldWiredCinematicBarsView: FC<WiredCinematicBarsProps> = ({ active, indicator, skipLabel, skipAllowed, onSkip }) => (
    <NativeTextTree>
        <div className={`octane-wired-cinematic__bar is-top octane-handheld-cinematic-bar${active ? ' is-active' : ''}`} data-testid="wired-cinematic-top">
            {active && (
                <>
                    <span className="octane-handheld-cinematic-bar__sign" data-testid="wired-cinematic-indicator">
                        <WiredCinematicIndicatorIcon />
                        <span className="octane-handheld-cinematic-bar__text">{indicator}</span>
                    </span>
                    {skipAllowed && (
                        <BaseButton className="octane-handheld-cinematic-bar__skip" data-testid="wired-cinematic-skip" onClick={onSkip}>
                            <WiredCinematicSkipIcon />
                            <span>{skipLabel}</span>
                        </BaseButton>
                    )}
                </>
            )}
        </div>
        <div
            className={`octane-wired-cinematic__bar is-bottom octane-handheld-cinematic-bar${active ? ' is-active' : ''}`}
            data-testid="wired-cinematic-bottom"
        />
    </NativeTextTree>
);
