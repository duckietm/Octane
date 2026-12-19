import type { CSSProperties, FC, RefObject } from 'react';
import { type IWiredUIKeyboardLayoutModel, WIRED_UI_KEYBOARD_TRANSPARENT_OPACITY, type WiredUIKeyboardLayout } from '../../../../api/wired/WiredUIKeyboard';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { WiredUIDialogIcon } from './WiredUIDialogIcon';
import { WiredUIKeyboardKeys, WiredUIKeyboardTransparencyToggle } from './WiredUIKeyboardKeys';

export interface HandheldWiredUIKeyboardViewProps {
    title: string;
    model: IWiredUIKeyboardLayoutModel;
    layout: WiredUIKeyboardLayout;
    pressed: readonly number[];
    captured: boolean;
    transparent: boolean;
    rootRef: RefObject<HTMLDivElement | null>;
    onPress: (code: number) => void;
    onToggleTransparency: () => void;
}

/**
 * The keyboard window on a phone (HandheldWiredUI.css): a glass pad docked low at the right over the room, the same
 * keys as 44 px pads a finger holds down (a held pad repeats like a held key), the transparency toggle in its head.
 * It never covers the room, so the room stays drawn behind it. WiredUIKeyboardView keeps the capture and the inputs.
 */
export const HandheldWiredUIKeyboardView: FC<HandheldWiredUIKeyboardViewProps> = (props) => {
    const { title, model, layout, pressed, captured, transparent, rootRef, onPress, onToggleTransparency } = props;
    const style: CSSProperties = { opacity: transparent ? WIRED_UI_KEYBOARD_TRANSPARENT_OPACITY : 1 };

    return (
        <NativeTextTree>
            <section
                ref={rootRef}
                aria-label={title}
                className={`octane-handheld-wired-ui-pad ${captured ? 'is-captured' : ''}`}
                data-testid="handheld-wired-ui-keyboard"
                data-wired-ui-window=""
                style={style}
            >
                <header className="octane-handheld-wired-ui-pad__head">
                    <WiredUIDialogIcon className="octane-handheld-wired-ui-pad__icon" type={3} />
                    <span className="octane-handheld-wired-ui-pad__title">{title}</span>
                    <WiredUIKeyboardTransparencyToggle
                        className="octane-handheld-wired-ui-pad__toggle"
                        transparent={transparent}
                        onToggle={onToggleTransparency}
                    />
                </header>
                <div className="octane-handheld-wired-ui-pad__keys">
                    <WiredUIKeyboardKeys layout={layout} model={model} pressed={pressed} onPress={onPress} />
                </div>
            </section>
        </NativeTextTree>
    );
};
