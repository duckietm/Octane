import type { FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import { isCinematicSkipAllowed } from '../../../../api/wired/WiredCinematic';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useRoom } from '../../../../hooks';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { sendCinematicSkip } from '../../../../hooks/wired/useWiredCinematicEvents';
import { useWiredCinematicStore } from '../../../../hooks/wired/wiredCinematicStore';
import { useWiredToolsState } from '../../../../hooks/wired-tools';
import { HandheldWiredCinematicBarsView } from './HandheldWiredCinematicBarsView';
import { WiredCinematicDarknessView } from './WiredCinematicDarknessView';
import { WiredCinematicFxView } from './WiredCinematicFxView';
import { type WiredCinematicBarsProps, WiredCinematicIndicatorIcon, WiredCinematicSkipIcon } from './WiredCinematicIndicatorIcon';
import { WiredCinematicSpeechView } from './WiredCinematicSpeechView';

/** The letterbox of the desktop: the indicator at the left of the top bar, the skip button in its middle. */
const WiredCinematicBars: FC<WiredCinematicBarsProps> = ({ active, indicator, skipLabel, skipAllowed, onSkip }) => (
    <>
        <div className={`octane-wired-cinematic__bar is-top${active ? ' is-active' : ''}`} data-testid="wired-cinematic-top">
            {active && (
                <>
                    <span className="octane-wired-cinematic__indicator" data-testid="wired-cinematic-indicator">
                        <WiredCinematicIndicatorIcon />
                        <span className="octane-wired-cinematic__indicator-text">{indicator}</span>
                    </span>
                    {skipAllowed && (
                        <BaseButton className="octane-wired-cinematic__skip" data-testid="wired-cinematic-skip" onClick={onSkip}>
                            <WiredCinematicSkipIcon />
                            <span>{skipLabel}</span>
                        </BaseButton>
                    )}
                </>
            )}
        </div>
        <div className={`octane-wired-cinematic__bar is-bottom${active ? ' is-active' : ''}`} data-testid="wired-cinematic-bottom" />
    </>
);

/**
 * The wired cinematic camera over the room (AIR CinematicCameraView): letterbox bars while the camera is controlled,
 * the "WIRED-CAMERA" sign, the skip button (controlled and the box allows it, or wired write rights outside play-test
 * mode; it only asks the server), the darkness and fx overlays and the speech bubbles. The state comes from
 * `useWiredCinematicStore`, fed by `useWiredCinematicEvents` in the room view.
 */
export const WiredCinematicView: FC<{}> = () => {
    const controlled = useWiredCinematicStore((state) => state.controlled);
    const allowSkip = useWiredCinematicStore((state) => !!state.control?.allowSkip);
    const roomId = useWiredCinematicStore((state) => state.roomId);
    const fx = useWiredCinematicStore((state) => state.fx);
    const darkness = useWiredCinematicStore((state) => state.darkness);
    const speeches = useWiredCinematicStore((state) => state.speeches);
    const { roomSettings = null, accountPreferences = null } = useWiredToolsState();
    const { roomSession = null } = useRoom('roomSession');
    const isHandheld = useIsHandheld();
    const playTest = !!accountPreferences?.playTestMode || !!roomSession?.playTestMode;
    const bars: WiredCinematicBarsProps = {
        active: controlled,
        indicator: localizeWithFallback('wired.cinematic.indicator', 'WIRED-CAMERA'),
        skipLabel: localizeWithFallback('wired.cinematic.skip', 'Skip'),
        skipAllowed: isCinematicSkipAllowed(controlled, allowSkip, !!roomSettings?.canModify, playTest),
        onSkip: sendCinematicSkip
    };

    return (
        <NativeTextTree>
            <div className={`octane-wired-cinematic${controlled ? ' is-controlled' : ''}${isHandheld ? ' is-handheld' : ''}`} data-testid="wired-cinematic">
                {darkness && <WiredCinematicDarknessView darkness={darkness} roomId={roomId} />}
                {fx.length > 0 && <WiredCinematicFxView fx={fx} />}
                {speeches.length > 0 && <WiredCinematicSpeechView handheld={isHandheld} roomId={roomId} speeches={speeches} />}
                {isHandheld ? <HandheldWiredCinematicBarsView {...bars} /> : <WiredCinematicBars {...bars} />}
            </div>
        </NativeTextTree>
    );
};
