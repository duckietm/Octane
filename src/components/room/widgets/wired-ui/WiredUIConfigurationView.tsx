import { type FC, type ReactNode, useState } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../../api';
import {
    type IWiredUIWindowData,
    normalizeWiredUIIdentifier,
    validateWiredUIConfiguration,
    WIRED_UI_LIMITS,
    WIRED_UI_TYPE
} from '../../../../api/wired/WiredUI';
import { sanitizeWiredUIEditorKeys, WIRED_UI_SUPPORTED_KEYS } from '../../../../api/wired/WiredUIKeyboard';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { CollapsibleSection } from '../../../../common/CollapsibleSection';
import { DraggableWindow } from '../../../../common/draggable-window/DraggableWindow';
import { HandheldActionBar, HandheldPageButton } from '../../../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { WiredUICutsceneEditorView } from './WiredUICutsceneEditorView';
import { WiredUIDialogEditorView } from './WiredUIDialogEditorView';
import { WiredUIKeyboardEditorView } from './WiredUIKeyboardEditorView';

/** AIR WiredUIConfigurationView frame widths: the cutscene 580, the keyboard 460, the dialogs 400. */
const FRAME_WIDTHS: Record<number, number> = { 3: 460, 5: 580 };

const CONFIGURATION_TITLES: Record<number, string> = {
    0: 'WIRED notification window',
    1: 'WIRED warning window',
    2: 'WIRED confirmation window',
    3: 'WIRED keyboard window',
    5: 'WIRED cutscene options window'
};

export interface WiredUIConfigurationViewProps {
    initial: IWiredUIWindowData;
    /** AIR wiredMenu.hasWritePermission: without it the editor is read-only and Save is off. */
    canWrite: boolean;
    saving: boolean;
    onSave: (draft: IWiredUIWindowData) => void;
    /** A draft the server would refuse: the code of its wired.ui.error text. */
    onInvalid: (code: number) => void;
    onClose: () => void;
}

/** The editor props every type's editor takes. */
export interface WiredUIEditorProps {
    draft: IWiredUIWindowData;
    readOnly: boolean;
    onChange: (patch: Partial<IWiredUIWindowData>) => void;
}

/** The type's starting draft: T (and W/A/S/D while bound) stripped from the keys, at least one cutscene option. */
const startDraft = (initial: IWiredUIWindowData): IWiredUIWindowData => ({
    ...initial,
    keys: initial.type === WIRED_UI_TYPE.KEYBOARD ? sanitizeWiredUIEditorKeys(initial.keys, initial.bindWasd) : [...initial.keys],
    options: initial.type === WIRED_UI_TYPE.CUTSCENE && !initial.options.length ? [{ id: '', text: '' }] : initial.options.map((option) => ({ ...option }))
});

/**
 * The configuration window of a wf_ui_* furni (AIR WiredUIConfigurationView): the server opens it, the type decides the
 * editor (a live preview for the dialogs, the on-screen keyboard, the cutscene's options) and the window group sits in a
 * folded section for every type but the cutscene. The draft is checked against the server's limits before it is sent.
 */
export const WiredUIConfigurationView: FC<WiredUIConfigurationViewProps> = (props) => {
    const { initial, canWrite, saving, onSave, onInvalid, onClose } = props;
    const isHandheld = useIsHandheld();
    const [draft, setDraft] = useState<IWiredUIWindowData>(() => startDraft(initial));
    const readOnly = !canWrite;
    const title = localizeWithFallback(`wired.ui.configuration.title.${draft.type}`, CONFIGURATION_TITLES[draft.type] ?? 'WIRED window');

    const onChange = (patch: Partial<IWiredUIWindowData>) => setDraft((current) => ({ ...current, ...patch }));

    const save = () => {
        if (readOnly || saving) return;

        const code = validateWiredUIConfiguration(draft, WIRED_UI_SUPPORTED_KEYS);

        if (code) {
            onInvalid(code);
            return;
        }

        onSave(draft);
    };

    let editor: ReactNode = null;

    switch (draft.type) {
        case WIRED_UI_TYPE.KEYBOARD:
            editor = <WiredUIKeyboardEditorView draft={draft} readOnly={readOnly} onChange={onChange} />;
            break;
        case WIRED_UI_TYPE.CUTSCENE:
            editor = <WiredUICutsceneEditorView draft={draft} readOnly={readOnly} onChange={onChange} />;
            break;
        default:
            editor = <WiredUIDialogEditorView draft={draft} readOnly={readOnly} onChange={onChange} />;
    }

    const windowGroup =
        draft.type === WIRED_UI_TYPE.CUTSCENE ? null : (
            <CollapsibleSection
                className="octane-wired-ui-config__group"
                triggerClassName="octane-wired-ui-config__group-trigger"
                defaultOpen={!!draft.windowGroup}
                title={<span className="octane-wired-ui-config__section-title">{localizeWithFallback('wired.ui.window_id', 'Window group')}</span>}
            >
                <p className="octane-wired-ui-config__help" data-native-wrap>
                    {localizeWithFallback('wired.ui.window_id.description', 'Optional: only one window from the same window group can be open at a time')}
                </p>
                <input
                    aria-label={localizeWithFallback('wired.ui.window_id', 'Window group')}
                    className="octane-wired-ui-config__input"
                    data-testid="wired-ui-window-group"
                    disabled={readOnly}
                    maxLength={WIRED_UI_LIMITS.WINDOW_GROUP}
                    spellCheck={false}
                    type="text"
                    value={draft.windowGroup}
                    onChange={(event) => onChange({ windowGroup: normalizeWiredUIIdentifier(event.target.value, WIRED_UI_LIMITS.WINDOW_GROUP) })}
                />
            </CollapsibleSection>
        );

    const body = (
        <div className={`octane-wired-ui-config__body is-type-${draft.type}`} data-testid="wired-ui-configuration">
            {editor}
            {windowGroup}
        </div>
    );

    if (isHandheld)
        return (
            <NativeTextTree>
                <DraggableWindow handheldSheet uniqueKey="wired-ui-configuration">
                    <HandheldSheetFrame className="octane-handheld-wired-ui-config" icon="icon-wired-tools" title={title} onClose={onClose}>
                        <div className="octane-handheld-wired-ui-config__scroll">{body}</div>
                        <HandheldActionBar className="octane-handheld-wired-ui-config__actions">
                            <HandheldPageButton testId="wired-ui-configuration-cancel" onClick={onClose}>
                                {LocalizeText('cancel')}
                            </HandheldPageButton>
                            <HandheldPageButton disabled={readOnly || saving} testId="wired-ui-configuration-save" tone="primary" onClick={save}>
                                {LocalizeText('wiredfurni.ready')}
                            </HandheldPageButton>
                        </HandheldActionBar>
                    </HandheldSheetFrame>
                </DraggableWindow>
            </NativeTextTree>
        );

    const width = FRAME_WIDTHS[draft.type] ?? 400;

    return (
        <NativeTextTree>
            <OctaneCardView
                className={`octane-wired-ui-config ${draft.type === WIRED_UI_TYPE.KEYBOARD || draft.type === WIRED_UI_TYPE.CUTSCENE ? 'is-scrolling' : ''}`}
                isResizable={false}
                style={{ width: `min(${width}px, calc(100vw - 24px))` }}
                theme="primary-slim"
                uniqueKey="wired-ui-configuration"
            >
                <OctaneCardHeaderView headerText={title} onCloseClick={onClose} />
                <OctaneCardContentView classNames={['octane-wired-ui-config__content']} gap={2}>
                    {body}
                    <div className="octane-wired-ui-config__actions">
                        <Button disabled={readOnly || saving} fullWidth variant="secondary" data-testid="wired-ui-configuration-save" onClick={save}>
                            {LocalizeText('wiredfurni.ready')}
                        </Button>
                        <Button fullWidth variant="secondary" onClick={onClose}>
                            {LocalizeText('cancel')}
                        </Button>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
