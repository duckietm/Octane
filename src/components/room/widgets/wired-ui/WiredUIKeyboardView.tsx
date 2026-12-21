import { type CSSProperties, type FC, useCallback, useRef, useState } from 'react';
import { wiredUIShownTitle } from '../../../../api/wired/WiredUI';
import { buildWiredUIKeyboardModel, type IWiredUIKeyboardLayoutModel, WIRED_UI_KEYBOARD_TRANSPARENT_OPACITY } from '../../../../api/wired/WiredUIKeyboard';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { sendWiredUIInput } from '../../../../hooks/wired/useWiredUIEvents';
import { useWiredUIKeyboardCapture } from '../../../../hooks/wired/useWiredUIKeyboardCapture';
import { useWiredUIKeyboardLayout } from '../../../../hooks/wired/useWiredUIKeyboardLayout';
import type { IWiredUIWindow } from '../../../../hooks/wired/wiredUIStore';
import { HandheldWiredUIKeyboardView } from './HandheldWiredUIKeyboardView';
import { WiredUIDialogIcon } from './WiredUIDialogIcon';
import { WiredUIKeyboardKeys, WiredUIKeyboardTransparencyToggle } from './WiredUIKeyboardKeys';

/** A width guess for the start position: AIR centres the window, then moves it 100 px off the right edge. */
const estimateWidth = (model: IWiredUIKeyboardLayoutModel) => {
    const widest = Math.max(0, ...[...model.digitRows, ...model.letterRows].map((row) => row.length));
    const clusters = model.arrows ? (model.wasd ? 2 : 1) * 110 : 0;

    return Math.max(200, widest * 38, clusters, model.space ? 240 : 0) + 24;
};

/**
 * The keyboard window (AIR KeyboardWiredUIView, wired_ui_keyboard_xml): the selected keys, which take the keyboard
 * while the window has it (a click on it takes the keys back), T opening the chat. It has no close button; a
 * transparency toggle sits in its place. Inputs never wait for the server.
 */
export const WiredUIKeyboardView: FC<{ window: IWiredUIWindow }> = ({ window: uiWindow }) => {
    const isHandheld = useIsHandheld();
    const [layout] = useWiredUIKeyboardLayout();
    const [transparent, setTransparent] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const { data } = uiWindow;
    const furniId = data.furniId;
    const onInput = useCallback((inputName: string) => sendWiredUIInput(furniId, inputName), [furniId]);
    const { captured, pressed, pressKey } = useWiredUIKeyboardCapture({
        visible: uiWindow.visible,
        keys: data.keys,
        bindWasd: data.bindWasd,
        repeatTrigger: data.repeatTrigger,
        layout,
        showCount: uiWindow.showCount,
        rootRef,
        onInput
    });
    const model = buildWiredUIKeyboardModel(data);
    const title = wiredUIShownTitle(data);
    const toggle = () => setTransparent((value) => !value);

    if (isHandheld)
        return (
            <HandheldWiredUIKeyboardView
                captured={captured}
                layout={layout}
                model={model}
                pressed={pressed}
                rootRef={rootRef}
                title={title}
                transparent={transparent}
                onPress={pressKey}
                onToggleTransparency={toggle}
            />
        );

    const width = estimateWidth(model);
    const style: CSSProperties = { opacity: transparent ? WIRED_UI_KEYBOARD_TRANSPARENT_OPACITY : 1 };

    return (
        <NativeTextTree>
            <OctaneCardView
                className={`octane-wired-ui-keyboard ${captured ? 'is-captured' : ''}`}
                data-wired-ui-window={furniId}
                initialPosition={{
                    x: Math.max(0, globalThis.innerWidth - width - 100),
                    y: Math.max(0, Math.round(globalThis.innerHeight / 2 - 110))
                }}
                isResizable={false}
                style={style}
                theme="primary-slim"
                uniqueKey={`wired-ui-${furniId}`}
            >
                <OctaneCardHeaderView classNames={['octane-wired-ui-keyboard__header']} headerText={title} noCloseButton onCloseClick={() => undefined}>
                    <WiredUIKeyboardTransparencyToggle className="octane-wired-ui-keyboard__transparency" transparent={transparent} onToggle={toggle} />
                </OctaneCardHeaderView>
                <OctaneCardContentView classNames={['octane-wired-ui-keyboard__content']} gap={2}>
                    <div ref={rootRef} className="octane-wired-ui-keyboard__capture" data-testid="wired-ui-keyboard">
                        <WiredUIDialogIcon className="octane-wired-ui-keyboard__icon" type={data.type} />
                        <WiredUIKeyboardKeys layout={layout} model={model} pressed={pressed} onPress={pressKey} />
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
