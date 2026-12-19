import { type FC, useEffect } from 'react';
import { localizeWithFallback, NotificationAlertType } from '../../../../api';
import { WIRED_UI_TYPE, wiredUIErrorText } from '../../../../api/wired/WiredUI';
import { useNotificationActions } from '../../../../hooks';
import { saveWiredUIConfiguration, useWiredUIEvents } from '../../../../hooks/wired/useWiredUIEvents';
import { useWiredUIStore } from '../../../../hooks/wired/wiredUIStore';
import { useWiredToolsState } from '../../../../hooks/wired-tools';
import { WiredUIConfigurationView } from './WiredUIConfigurationView';
import { WiredUICutsceneView } from './WiredUICutsceneView';
import { WiredUIDialogView } from './WiredUIDialogView';
import { WiredUIKeyboardView } from './WiredUIKeyboardView';
import { WiredUISafetyWarningView } from './WiredUISafetyWarningView';

/**
 * The official Wired UI (AIR WiredUIController): the configuration window of a wf_ui_* furni, the windows wired shows
 * to players (dialogs, the keyboard, the cutscene options) and the once-per-session safety warning.
 */
export const WiredUIWidgetView: FC<{}> = () => {
    useWiredUIEvents();

    const configuration = useWiredUIStore((state) => state.configuration);
    const generation = useWiredUIStore((state) => state.configurationGeneration);
    const saving = useWiredUIStore((state) => state.saving);
    const errorCode = useWiredUIStore((state) => state.errorCode);
    const windows = useWiredUIStore((state) => state.windows);
    const safetyOpen = useWiredUIStore((state) => state.safetyOpen);
    const closeConfiguration = useWiredUIStore((state) => state.closeConfiguration);
    // AIR saveConfiguration returns early without wiredMenu.hasWritePermission; the editor stays read-only.
    const { roomSettings } = useWiredToolsState();
    const canWrite = !!roomSettings?.canModify;
    const { simpleAlert } = useNotificationActions();

    // AIR shows a refused save as an alert titled ${wiredfurni.error.title} with ${wired.ui.error.<code>}.
    useEffect(() => {
        if (!errorCode) return;

        useWiredUIStore.getState().clearError();
        simpleAlert(wiredUIErrorText(errorCode), NotificationAlertType.DEFAULT, null, null, localizeWithFallback('wiredfurni.error.title', 'Update failed'));
    }, [errorCode, simpleAlert]);

    const showInvalid = (code: number) =>
        simpleAlert(wiredUIErrorText(code), NotificationAlertType.DEFAULT, null, null, localizeWithFallback('wiredfurni.error.title', 'Update failed'));

    return (
        <>
            {configuration && (
                <WiredUIConfigurationView
                    key={`${configuration.furniId}:${generation}`}
                    initial={configuration}
                    canWrite={canWrite}
                    saving={saving}
                    onClose={closeConfiguration}
                    onInvalid={showInvalid}
                    onSave={(draft) => canWrite && saveWiredUIConfiguration(draft)}
                />
            )}
            {Object.entries(windows).map(([furniId, window]) => {
                if (!window.visible) return null;

                switch (window.data.type) {
                    case WIRED_UI_TYPE.KEYBOARD:
                        return <WiredUIKeyboardView key={furniId} window={window} />;
                    case WIRED_UI_TYPE.CUTSCENE:
                        return <WiredUICutsceneView key={`${furniId}:${window.showCount}`} window={window} />;
                    default:
                        return <WiredUIDialogView key={furniId} window={window} />;
                }
            })}
            {safetyOpen && <WiredUISafetyWarningView />}
        </>
    );
};
