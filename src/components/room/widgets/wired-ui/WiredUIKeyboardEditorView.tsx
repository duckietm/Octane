import { FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import { WIRED_UI_LIMITS } from '../../../../api/wired/WiredUI';
import {
    isWiredUIEditorKeySelected,
    isWiredUIWasdKey,
    sanitizeWiredUIEditorKeys,
    toggleWiredUIEditorKey,
    WIRED_UI_CHAT_KEY,
    WIRED_UI_KEY,
    WIRED_UI_KEY_ROWS,
    wiredUIArrowKey,
    wiredUIKeyInputName,
    wiredUIKeyLabel
} from '../../../../api/wired/WiredUIKeyboard';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../common/ToggleButton';
import { Hint } from '../../../../common/Tooltip';
import type { WiredUIEditorProps } from './WiredUIConfigurationView';

/**
 * The keyboard window's editor (AIR KeyboardWiredUIEditorPreset): the title, the WASD binding and the repeat, and the
 * whole keyboard whose keys toggle on a click (the chosen ones blue). T is reserved for the chat; while W/A/S/D are
 * bound they follow the arrows and cannot be toggled themselves.
 */
export const WiredUIKeyboardEditorView: FC<WiredUIEditorProps> = ({ draft, readOnly, onChange }) => {
    const onToggle = (code: number) => onChange({ keys: toggleWiredUIEditorKey(draft.keys, code, draft.bindWasd) });

    const keyHint = (code: number) => {
        if (code === WIRED_UI_CHAT_KEY) return localizeWithFallback('wired.ui.keyboard.chat_shortcut', 'Reserved to open the chat bar until Enter is pressed');

        const name = wiredUIKeyInputName(draft.bindWasd ? wiredUIArrowKey(code) : code);

        return name ? `keyboard.${name}` : '';
    };

    return (
        <NativeTextTree>
            <div className="octane-wired-ui-editor octane-wired-ui-keyboard-editor">
                <label className="octane-wired-ui-config__field">
                    <span className="octane-wired-ui-config__section-title">{localizeWithFallback('wired.ui.title', 'Title')}</span>
                    <input
                        className="octane-wired-ui-config__input"
                        data-testid="wired-ui-keyboard-title"
                        disabled={readOnly}
                        maxLength={WIRED_UI_LIMITS.TITLE}
                        placeholder={localizeWithFallback('wired.ui.default.title.3', 'Keyboard controls')}
                        type="text"
                        value={draft.title}
                        onChange={(event) => onChange({ title: event.target.value.slice(0, WIRED_UI_LIMITS.TITLE) })}
                    />
                </label>
                <label className="octane-wired-ui-config__check">
                    <Checkbox
                        checked={draft.bindWasd}
                        disabled={readOnly}
                        onCheckedChange={(bindWasd) => onChange({ bindWasd, keys: sanitizeWiredUIEditorKeys(draft.keys, bindWasd) })}
                    />
                    <span>{localizeWithFallback('wired.ui.keyboard.bind_wasd', 'Bind the WASD keys to the arrow keys')}</span>
                </label>
                <p className="octane-wired-ui-config__help">
                    {localizeWithFallback(
                        'wired.ui.keyboard.bind_wasd.note',
                        "The input counts as pressing the arrow keys. Users can adapt WASD locally to their keyboard layout in 'Other settings'"
                    )}
                </p>
                <label className="octane-wired-ui-config__check">
                    <Checkbox checked={draft.repeatTrigger} disabled={readOnly} onCheckedChange={(repeatTrigger) => onChange({ repeatTrigger })} />
                    <span>{localizeWithFallback('wired.ui.keyboard.repeat_trigger', 'Repeat the trigger while a key is held')}</span>
                </label>
                <p className="octane-wired-ui-config__help">
                    {localizeWithFallback(
                        'wired.ui.keyboard.repeat_trigger.note',
                        'While a key is held, the input repeats. When this is off, the input fires once per key press'
                    )}
                </p>
                <p className="octane-wired-ui-config__help">
                    {localizeWithFallback(
                        'wired.ui.keyboard.editor.description',
                        'Select the keys users may press. The chosen keys appear in the keyboard window'
                    )}
                </p>
                <div className="octane-wired-ui-keyboard-editor__keys" data-testid="wired-ui-keyboard-editor">
                    {WIRED_UI_KEY_ROWS.map((row) => (
                        <div key={row.join('-')} className="octane-wired-ui-keyboard-editor__row">
                            {row.map((code) => {
                                const reserved = code === WIRED_UI_CHAT_KEY;
                                const following = draft.bindWasd && isWiredUIWasdKey(code);
                                const label = wiredUIKeyLabel(code);

                                return (
                                    <Hint key={code} content={keyHint(code)} disabled={!keyHint(code)}>
                                        <ToggleButton
                                            aria-label={label}
                                            className={`octane-wired-ui-key ${code === WIRED_UI_KEY.SPACE ? 'is-space' : ''} ${code === WIRED_UI_KEY.ENTER ? 'is-enter' : ''} ${following ? 'is-following' : ''}`}
                                            data-key={code}
                                            disabled={readOnly || reserved || following}
                                            pressed={!reserved && isWiredUIEditorKeySelected(draft.keys, code, draft.bindWasd)}
                                            onPressedChange={() => onToggle(code)}
                                        >
                                            {label}
                                        </ToggleButton>
                                    </Hint>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </NativeTextTree>
    );
};
