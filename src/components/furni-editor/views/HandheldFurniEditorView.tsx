import type { FC, ReactNode } from 'react';
import { localizeWithFallback } from '../../../api';
import { BaseButton } from '../../../common/BaseButton';
import { DraggableWindow } from '../../../common/draggable-window/DraggableWindow';
import { HandheldSheetFrame } from '../../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';

export type HandheldFurniEditorTab = 'search' | 'edit';

export interface HandheldFurniEditorViewProps {
    activeTab: HandheldFurniEditorTab;
    /** The Edit tab only exists while a furni is open, as the desktop's Edit tab only answers then. */
    hasSelection: boolean;
    error: string | null;
    /** FurniEditorSearchView, which branches into HandheldFurniEditorSearchView on its own. */
    searchView: ReactNode;
    /** FurniEditorEditView of the open furni (null when none is open), reflowed into one column by HandheldStaffTools.css. */
    editView: ReactNode;
    onTab: (tab: HandheldFurniEditorTab) => void;
    onDismissError: () => void;
    onClose: () => void;
}

/**
 * The furni editor on a phone (HandheldStaffTools.css): the shared sheet with Search and Edit as pill tabs, the error
 * of the last request as a strip with its dismiss button, and the page of the tab. The search is a card list of its
 * own; the editor is the desktop's (every field, suggestion, save, delete and furnidata action) in one column.
 */
export const HandheldFurniEditorView: FC<HandheldFurniEditorViewProps> = ({
    activeTab,
    hasSelection,
    error,
    searchView,
    editView,
    onTab,
    onDismissError,
    onClose
}) => {
    const tabs = [
        { id: 'search', label: localizeWithFallback('octane.furni_editor.search', 'Search') },
        ...(hasSelection ? [{ id: 'edit', label: localizeWithFallback('octane.furni_editor.edit', 'Edit') }] : [])
    ];
    const title = localizeWithFallback('octane.furni_editor.furni_editor', 'Furni Editor');

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet uniqueKey="furni-editor">
                <HandheldSheetFrame
                    activeTab={activeTab}
                    className="octane-handheld-staff octane-handheld-staff-furni"
                    icon="icon-furnieditor"
                    tabs={tabs}
                    tabsLabel={title}
                    title={title}
                    onClose={onClose}
                    onTab={(id) => onTab(id as HandheldFurniEditorTab)}
                >
                    {error && (
                        <div className="octane-handheld-staff__error is-dismissable" role="alert">
                            <span>{error}</span>
                            <BaseButton
                                aria-label={localizeWithFallback('octane.furni_editor.dismiss_error', 'dismiss error')}
                                className="octane-handheld-staff__error-close"
                                type="button"
                                onClick={onDismissError}
                            >
                                <svg aria-hidden="true" viewBox="0 0 16 16">
                                    <path d="M4 4 L12 12 M12 4 L4 12" />
                                </svg>
                            </BaseButton>
                        </div>
                    )}
                    <div className="octane-handheld-staff__scroll" data-tab={activeTab}>
                        {activeTab === 'search' && searchView}
                        {activeTab === 'edit' && <div className="octane-furni-editor octane-handheld-staff-furni__edit">{editView}</div>}
                    </div>
                </HandheldSheetFrame>
            </DraggableWindow>
        </NativeTextTree>
    );
};
