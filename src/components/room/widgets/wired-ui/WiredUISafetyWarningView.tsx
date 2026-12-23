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
    note: string;
    button: string;
    ready: boolean;
    onAcknowledge: () => void;
    /** The second button, only for the question that turns the warnings off. */
    cancel?: { label: string; onClick: () => void };
}

/** The seconds left before the main button may be pressed. */
const useSafetyCountdown = (): number => {
    const [secondsLeft, setSecondsLeft] = useState(WIRED_UI_SAFETY_COUNTDOWN_SECONDS);

    useEffect(() => {
        if (secondsLeft <= 0) return;

        const timeout = setTimeout(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);

        return () => clearTimeout(timeout);
    }, [secondsLeft]);

    return secondsLeft;
};

const WiredUISafetyDialog: FC<{ content: WiredUISafetyContent }> = ({ content }) => {
    const isHandheld = useIsHandheld();

    if (isHandheld) return <HandheldWiredUISafetyWarningView content={content} />;

    return (
        <NativeTextTree>
            <AirModalDialog caption={content.title} className="octane-wired-ui-safety" noCloseButton width={340} onClose={() => undefined}>
                <div className="octane-wired-ui-safety__content" data-testid="wired-ui-safety">
                    <p className="octane-wired-ui-safety__message">{content.message}</p>
                    <p className="octane-wired-ui-safety__session">{content.note}</p>
                    <BaseButton className="octane-wired-ui-safety__button" disabled={!content.ready} onClick={content.onAcknowledge}>
                        {content.button}
                    </BaseButton>
                    {content.cancel && (
                        <BaseButton className="octane-wired-ui-safety__button" onClick={content.cancel.onClick}>
                            {content.cancel.label}
                        </BaseButton>
                    )}
                </div>
            </AirModalDialog>
        </NativeTextTree>
    );
};

/**
 * The safety warning of rooms with player-made windows (AIR WiredUISafetyWarningView, wired_ui_safety_warning_xml): a
 * modal without a close button whose acknowledge button counts down five seconds first. Acknowledged once a session.
 */
export const WiredUISafetyWarningView: FC = () => {
    const acknowledgeSafety = useWiredUIStore((state) => state.acknowledgeSafety);
    const secondsLeft = useSafetyCountdown();
    const ready = secondsLeft <= 0;

    return (
        <WiredUISafetyDialog
            content={{
                title: localizeWithFallback('wired.ui.safety.title', 'Room safety'),
                message: localizeWithFallback(
                    'wired.ui.safety.message',
                    'This room uses custom windows made by players. The room builders write the text and decide what every button does.\n\nBeware of scammers!'
                ).replace(/\\n/g, '\n'),
                note: localizeWithFallback('wired.ui.safety.session', 'You only see this reminder once per session.'),
                button: ready
                    ? localizeWithFallback('wired.ui.safety.acknowledge', 'I understand')
                    : localizeWithFallback('wired.ui.safety.countdown', 'I understand (%seconds% s)', ['seconds'], [String(secondsLeft)]),
                ready,
                onAcknowledge: () => ready && acknowledgeSafety()
            }}
        />
    );
};

/** The question behind "Skip custom window warnings" in the settings: the same dialog and countdown, with a way back. */
export const WiredUIIgnoreWarningsView: FC<{ onConfirm: () => void; onCancel: () => void }> = ({ onConfirm, onCancel }) => {
    const secondsLeft = useSafetyCountdown();
    const ready = secondsLeft <= 0;

    return (
        <WiredUISafetyDialog
            content={{
                title: localizeWithFallback('wired.ui.safety.ignore.title', 'Turn off window warnings?'),
                message: localizeWithFallback(
                    'wired.ui.safety.ignore.message',
                    'Players write the text of custom windows and decide what every button does. A scammer can make such a window look official.'
                ).replace(/\\n/g, '\n'),
                note: localizeWithFallback(
                    'wired.ui.safety.ignore.note',
                    'The warning stays off in every room, also after you log in again. You can turn it back on in the Other settings.'
                ),
                button: ready
                    ? localizeWithFallback('wired.ui.safety.ignore.confirm', 'Turn off warnings')
                    : localizeWithFallback('wired.ui.safety.ignore.countdown', 'Turn off warnings (%seconds% s)', ['seconds'], [String(secondsLeft)]),
                ready,
                onAcknowledge: () => ready && onConfirm(),
                cancel: { label: localizeWithFallback('wired.ui.safety.ignore.cancel', 'Keep warnings on'), onClick: onCancel }
            }}
        />
    );
};
