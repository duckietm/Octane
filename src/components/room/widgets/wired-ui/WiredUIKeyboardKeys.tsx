import type { FC, PointerEvent } from 'react';
import { localizeWithFallback } from '../../../../api';
import {
    type IWiredUIKeyboardLayoutModel,
    WIRED_UI_KEY,
    type WiredUIKeyboardLayout,
    wiredUIKeyForLayout,
    wiredUIKeyLabel
} from '../../../../api/wired/WiredUIKeyboard';
import transparencyIcon from '../../../../assets/images/wired/ui/transparency.png';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../common/ToggleButton';
import { Hint } from '../../../../common/Tooltip';

/** Everything the key grid needs, the same on the desktop and on a phone. */
export interface WiredUIKeyboardKeysProps {
    model: IWiredUIKeyboardLayoutModel;
    layout: WiredUIKeyboardLayout;
    pressed: readonly number[];
    onPress: (code: number) => void;
}

/** One on-screen key; a press (mouse or finger) is the same as the hardware key. */
const KeyButton: FC<{ code: number; label: string; enabled?: boolean; pressed: boolean; className?: string; onPress: (code: number) => void }> = ({
    code,
    label,
    enabled = true,
    pressed,
    className = '',
    onPress
}) => (
    <BaseButton
        className={`octane-wired-ui-key ${pressed ? 'is-pressed' : ''} ${className}`.trim()}
        data-key={code}
        disabled={!enabled}
        tabIndex={-1}
        onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
            event.preventDefault();

            if (enabled) onPress(code);
        }}
    >
        {label}
    </BaseButton>
);

/**
 * The selected keys as AIR lays them out (KeyboardWiredUIView): digit rows, letter rows (6 a row), the direction
 * cluster (all four arrows once one is selected, the others off) with the W/A/S/D cluster beside it while they are bound,
 * then Space and Enter. W/A/S/D send their arrow; their labels follow the keyboard layout preference.
 */
export const WiredUIKeyboardKeys: FC<WiredUIKeyboardKeysProps> = ({ model, layout, pressed, onPress }) => {
    const isPressed = (code: number) => pressed.includes(code);
    const clusterKey = (code: number) => {
        switch (code) {
            case WIRED_UI_KEY.UP:
            case WIRED_UI_KEY.W:
                return 'is-up';
            case WIRED_UI_KEY.LEFT:
            case WIRED_UI_KEY.A:
                return 'is-left';
            case WIRED_UI_KEY.DOWN:
            case WIRED_UI_KEY.S:
                return 'is-down';
            default:
                return 'is-right';
        }
    };

    return (
        <NativeTextTree>
            <div className="octane-wired-ui-keys" data-testid="wired-ui-keys">
                {[...model.digitRows, ...model.letterRows].map((row) => (
                    <div key={row.join('-')} className="octane-wired-ui-keys__row">
                        {row.map((code) => (
                            <KeyButton key={code} code={code} label={wiredUIKeyLabel(code)} pressed={isPressed(code)} onPress={onPress} />
                        ))}
                    </div>
                ))}
                {model.arrows && (
                    <div className="octane-wired-ui-keys__clusters">
                        {model.wasd && (
                            <div className="octane-wired-ui-keys__cluster is-wasd">
                                {model.wasd.map((key) => (
                                    <KeyButton
                                        key={key.code}
                                        className={clusterKey(key.code)}
                                        code={key.arrow}
                                        enabled={key.enabled}
                                        label={wiredUIKeyLabel(wiredUIKeyForLayout(key.code, layout))}
                                        pressed={isPressed(key.arrow)}
                                        onPress={onPress}
                                    />
                                ))}
                            </div>
                        )}
                        <div className="octane-wired-ui-keys__cluster is-arrows">
                            {model.arrows.map((key) => (
                                <KeyButton
                                    key={key.code}
                                    className={clusterKey(key.code)}
                                    code={key.code}
                                    enabled={key.enabled}
                                    label={wiredUIKeyLabel(key.code)}
                                    pressed={isPressed(key.code)}
                                    onPress={onPress}
                                />
                            ))}
                        </div>
                    </div>
                )}
                {(model.space || model.enter) && (
                    <div className="octane-wired-ui-keys__row is-bottom">
                        {model.space && (
                            <KeyButton
                                className="is-space"
                                code={WIRED_UI_KEY.SPACE}
                                label={wiredUIKeyLabel(WIRED_UI_KEY.SPACE)}
                                pressed={isPressed(WIRED_UI_KEY.SPACE)}
                                onPress={onPress}
                            />
                        )}
                        {model.enter && (
                            <KeyButton
                                className="is-enter"
                                code={WIRED_UI_KEY.ENTER}
                                label={wiredUIKeyLabel(WIRED_UI_KEY.ENTER)}
                                pressed={isPressed(WIRED_UI_KEY.ENTER)}
                                onPress={onPress}
                            />
                        )}
                    </div>
                )}
            </div>
        </NativeTextTree>
    );
};

/** The transparency toggle that sits where the close button would (AIR: blend between 1 and 0.3). */
export const WiredUIKeyboardTransparencyToggle: FC<{ transparent: boolean; className?: string; onToggle: () => void }> = ({
    transparent,
    className = '',
    onToggle
}) => {
    const label = localizeWithFallback('wired.ui.keyboard.transparency', 'Toggle window transparency');

    return (
        <Hint content={label}>
            <ToggleButton
                aria-label={label}
                className={`octane-wired-ui-transparency ${className}`.trim()}
                data-testid="wired-ui-keyboard-transparency"
                pressed={transparent}
                onPressedChange={onToggle}
            >
                <img alt="" aria-hidden="true" draggable={false} src={transparencyIcon} />
            </ToggleButton>
        </Hint>
    );
};
