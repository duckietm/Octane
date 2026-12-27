import type { FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import { type IWiredUIOption, normalizeWiredUIIdentifier, WIRED_UI_LIMITS } from '../../../../api/wired/WiredUI';
import removeIcon from '../../../../assets/images/wired/ui/input_remove.png';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import type { WiredUIEditorProps } from './WiredUIConfigurationView';

/**
 * The cutscene options window's editor (AIR CutsceneWiredUIEditorPreset / CutsceneOptionRowPreset, in its order: a
 * label, its field, its note): the window id (unique among the room's options windows), the title and 1 to 20 options, each a text and an optional id (empty: its
 * position). Removing a row moves the later ones up; the last row cannot go.
 */
export const WiredUICutsceneEditorView: FC<WiredUIEditorProps> = ({ draft, readOnly, onChange }) => {
    const options = draft.options;

    const setOption = (index: number, patch: Partial<IWiredUIOption>) =>
        onChange({ options: options.map((option, position) => (position === index ? { ...option, ...patch } : option)) });
    const removeOption = (index: number) => {
        if (options.length <= 1) return;

        onChange({ options: options.filter((_, position) => position !== index) });
    };
    const addOption = () => {
        if (options.length >= WIRED_UI_LIMITS.MAX_OPTIONS) return;

        onChange({ options: [...options, { id: '', text: '' }] });
    };
    const removeLabel = localizeWithFallback('wired.ui.cutscene.remove_option', 'Remove option');

    return (
        <NativeTextTree>
            <div className="octane-wired-ui-editor octane-wired-ui-cutscene-editor">
                <label className="octane-wired-ui-config__field">
                    <span className="octane-wired-ui-config__section-title">{localizeWithFallback('wired.ui.cutscene.identifier', 'Window ID')}</span>
                    <input
                        className="octane-wired-ui-config__input"
                        data-testid="wired-ui-cutscene-identifier"
                        disabled={readOnly}
                        maxLength={WIRED_UI_LIMITS.IDENTIFIER}
                        placeholder="question1"
                        spellCheck={false}
                        type="text"
                        value={draft.identifier}
                        onChange={(event) => onChange({ identifier: normalizeWiredUIIdentifier(event.target.value, WIRED_UI_LIMITS.IDENTIFIER) })}
                    />
                    <span className="octane-wired-ui-config__help" data-native-wrap>
                        {localizeWithFallback('wired.ui.cutscene.identifier.description', 'Choose an ID that is unique among the options windows in this room')}
                    </span>
                </label>
                <label className="octane-wired-ui-config__field">
                    <span className="octane-wired-ui-config__section-title">{localizeWithFallback('wired.ui.title', 'Title')}</span>
                    <input
                        className="octane-wired-ui-config__input"
                        data-testid="wired-ui-cutscene-title"
                        disabled={readOnly}
                        maxLength={WIRED_UI_LIMITS.TITLE}
                        placeholder={localizeWithFallback('wired.ui.cutscene.default_title', 'Choose an option:')}
                        type="text"
                        value={draft.title}
                        onChange={(event) => onChange({ title: event.target.value.slice(0, WIRED_UI_LIMITS.TITLE) })}
                    />
                </label>
                <span className="octane-wired-ui-config__section-title">{localizeWithFallback('wired.ui.cutscene.options', 'Options')}</span>
                <ol className="octane-wired-ui-cutscene-editor__options" data-testid="wired-ui-cutscene-options">
                    {options.map((option, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: an option's id is typed in its own row and may be empty, so the row is its numbered position
                        <li key={index} className="octane-wired-ui-cutscene-editor__option">
                            <span className="octane-wired-ui-cutscene-editor__number">{index + 1}</span>
                            <input
                                aria-label={localizeWithFallback('wired.ui.cutscene.option_text', 'Option text')}
                                className="octane-wired-ui-config__input octane-wired-ui-cutscene-editor__text"
                                disabled={readOnly}
                                maxLength={WIRED_UI_LIMITS.OPTION_TEXT}
                                placeholder={localizeWithFallback('wired.ui.cutscene.option_text', 'Option text')}
                                type="text"
                                value={option.text}
                                onChange={(event) =>
                                    setOption(index, { text: event.target.value.replace(/[\r\n]/g, '').slice(0, WIRED_UI_LIMITS.OPTION_TEXT) })
                                }
                            />
                            <label className="octane-wired-ui-cutscene-editor__id">
                                <span>{localizeWithFallback('wired.ui.cutscene.option_id', 'ID:')}</span>
                                <input
                                    className="octane-wired-ui-config__input"
                                    disabled={readOnly}
                                    maxLength={WIRED_UI_LIMITS.OPTION_ID}
                                    placeholder={String(index + 1)}
                                    spellCheck={false}
                                    type="text"
                                    value={option.id}
                                    onChange={(event) => setOption(index, { id: normalizeWiredUIIdentifier(event.target.value, WIRED_UI_LIMITS.OPTION_ID) })}
                                />
                            </label>
                            <Hint content={removeLabel}>
                                <BaseButton
                                    aria-label={removeLabel}
                                    className="octane-wired-ui-cutscene-editor__remove"
                                    disabled={readOnly || options.length <= 1}
                                    onClick={() => removeOption(index)}
                                >
                                    <img alt="" aria-hidden="true" draggable={false} src={removeIcon} />
                                </BaseButton>
                            </Hint>
                        </li>
                    ))}
                </ol>
                {options.length < WIRED_UI_LIMITS.MAX_OPTIONS && (
                    <BaseButton className="octane-wired-ui-cutscene-editor__add" data-testid="wired-ui-cutscene-add" disabled={readOnly} onClick={addOption}>
                        {localizeWithFallback('wired.ui.cutscene.add_option', 'Add option')}
                    </BaseButton>
                )}
            </div>
        </NativeTextTree>
    );
};
