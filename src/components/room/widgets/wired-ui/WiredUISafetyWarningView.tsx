import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback } from '../../../../api';
import { AirModalDialog } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useWiredUIStore } from '../../../../hooks/wired/wiredUIStore';
import { HandheldWiredUISafetyWarningView } from './HandheldWiredUISafetyWarningView';

/** AIR Timer(1000, 5): the acknowledge button waits five seconds. */
export const WIRED_UI_SAFETY_COUNTDOWN_SECONDS = 5;

export interface WiredUISafetyContent {
    title: string;
    message: string;
    session: string;
    button: string;
    ready: boolean;
    onAcknowledge: () => void;
}

/**
 * The safety warning of rooms with player-made windows (AIR WiredUISafetyWarningView, wired_ui_safety_warning_xml): a
 * modal without a close button whose acknowledge button counts down five seconds first. Acknowledged once a session.
 */
export const WiredUISafetyWarningView: FC<{}> = () => {
    const isHandheld = useIsHandheld();
    const acknowledgeSafety = useWiredUIStore((state) => state.acknowledgeSafety);
    const [secondsLeft, setSecondsLeft] = useState(WIRED_UI_SAFETY_COUNTDOWN_SECONDS);

    useEffect(() => {
        if (secondsLeft <= 0) return;

        const timeout = setTimeout(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);

        return () => clearTimeout(timeout);
    }, [secondsLeft]);

    const ready = secondsLeft <= 0;
    const content: WiredUISafetyContent = {
        title: localizeWithFallback('wired.ui.safety.title', 'Room safety'),
        message: localizeWithFallback(
            'wired.ui.safety.message',
            'This room uses custom windows made by players. The room builders write the text and decide what every button does.\n\nBeware of scammers!'
        ).replace(/\\n/g, '\n'),
        session: localizeWithFallback('wired.ui.safety.session', 'You only see this reminder once per session.'),
        button: ready
            ? localizeWithFallback('wired.ui.safety.acknowledge', 'I understand')
            : localizeWithFallback('wired.ui.safety.countdown', 'I understand (%seconds% s)', ['seconds'], [String(secondsLeft)]),
        ready,
        onAcknowledge: () => ready && acknowledgeSafety()
    };

    if (isHandheld) return <HandheldWiredUISafetyWarningView content={content} />;

    return (
        <NativeTextTree>
            <AirModalDialog caption={content.title} className="octane-wired-ui-safety" noCloseButton width={340} onClose={() => undefined}>
                <div className="octane-wired-ui-safety__content" data-testid="wired-ui-safety">
                    <p className="octane-wired-ui-safety__message">{content.message}</p>
                    <p className="octane-wired-ui-safety__session">{content.session}</p>
                    <BaseButton className="octane-wired-ui-safety__button" disabled={!ready} onClick={content.onAcknowledge}>
                        {content.button}
                    </BaseButton>
                </div>
            </AirModalDialog>
        </NativeTextTree>
    );
};
