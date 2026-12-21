import { AddLinkEventTracker, type ILinkEventTracker, RemoveLinkEventTracker } from '@octane/renderer';
import { type FC, useCallback, useEffect, useEffectEvent, useState } from 'react';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardTabsItemView, OctaneCardTabsView, OctaneCardView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { useHasPermission } from '../../hooks';
import { useFurniEditor } from '../../hooks/furni-editor';
import { lineQueryFor } from './furniEditorSuggestions';
import { FurniEditorEditView } from './views/FurniEditorEditView';
import { FurniEditorSearchView } from './views/FurniEditorSearchView';
import '../../css/furni-editor/FurniEditorAirText.css';
import { localizeWithFallback } from '../../api';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { HandheldFurniEditorView } from './views/HandheldFurniEditorView';

const TAB_SEARCH = 0;
const TAB_EDIT = 1;

export const FurniEditorView: FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [activeTab, setActiveTab] = useState(TAB_SEARCH);

    const {
        items,
        total,
        page,
        loading,
        error,
        clearError,
        selectedItem,
        setSelectedItem,
        catalogItems,
        furniDataEntry,
        furniDataDiagnostic,
        interactions,
        relatedItems,
        probeRelated,
        searchItems,
        loadDetail,
        loadBySpriteId,
        updateItem,
        deleteItem,
        loadInteractions,
        updateFurnidata,
        revertFurnidata,
        updateFurnidataStructure,
        syncPublicName,
        importText,
        importResult
    } = useFurniEditor();

    const isMod = useHasPermission('acc_catalogfurni');

    // Auto-switch to edit tab when an item is selected
    useEffect(() => {
        if (selectedItem) setActiveTab(TAB_EDIT);
    }, [selectedItem]);

    useEffect(() => {
        if (!isMod) return;

        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'show':
                        setIsVisible(true);
                        return;
                    case 'hide':
                        setIsVisible(false);
                        return;
                    case 'toggle':
                        setIsVisible((prev) => !prev);
                        return;
                }
            },
            eventUrlPrefix: 'furni-editor/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, [isMod]);

    const onVisibilityChange = useEffectEvent(() => {
        if (isVisible) loadInteractions();
    });

    useEffect(() => onVisibilityChange(), [isVisible]);

    // Escape to close
    useEffect(() => {
        if (!isVisible) return;

        const handler = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;

            // Closes the editor itself; the shared window Escape must not close another window as well.
            e.preventDefault();
            setIsVisible(false);
        };

        window.addEventListener('keydown', handler);

        return () => window.removeEventListener('keydown', handler);
    }, [isVisible]);

    useEffect(() => {
        if (!isMod) return;

        const handler = (e: CustomEvent<{ spriteId: number }>) => {
            const { spriteId } = e.detail;

            setIsVisible(true);
            loadBySpriteId(spriteId);
        };

        window.addEventListener('furni-editor:open', handler);

        return () => window.removeEventListener('furni-editor:open', handler);
    }, [isMod, loadBySpriteId]);

    // Every open furni gets a probe for its line: siblings and duplicates come from it.
    const probeSelectedLine = useEffectEvent(() => {
        probeRelated(selectedItem ? lineQueryFor(selectedItem.itemName) : '');
    });

    useEffect(() => probeSelectedLine(), [selectedItem?.id, selectedItem?.itemName, probeRelated]);

    const handleSelect = useCallback(
        (id: number) => {
            loadDetail(id);
        },
        [loadDetail]
    );

    const handleBack = useCallback(() => {
        setSelectedItem(null);
        setActiveTab(TAB_SEARCH);
    }, [setSelectedItem]);

    const handleClose = useCallback(() => {
        setIsVisible(false);
    }, []);

    const isHandheld = useIsHandheld();

    if (!isVisible || !isMod) return null;

    const searchView = (
        <FurniEditorSearchView
            items={items}
            total={total}
            page={page}
            loading={loading}
            interactions={interactions}
            onSearch={searchItems}
            onSelect={handleSelect}
        />
    );
    const editView = selectedItem && (
        <FurniEditorEditView
            item={selectedItem}
            catalogItems={catalogItems}
            furniDataEntry={furniDataEntry}
            furniDataDiagnostic={furniDataDiagnostic}
            interactions={interactions}
            relatedItems={relatedItems}
            loading={loading}
            onUpdate={updateItem}
            onDelete={deleteItem}
            onBack={handleBack}
            onUpdateFurnidata={updateFurnidata}
            onRevertFurnidata={revertFurnidata}
            onUpdateFurnidataStructure={updateFurnidataStructure}
            onSyncPublicName={syncPublicName}
            onImportText={importText}
            importResult={importResult}
        />
    );

    if (isHandheld)
        return (
            <HandheldFurniEditorView
                activeTab={activeTab === TAB_EDIT && selectedItem ? 'edit' : 'search'}
                editView={editView}
                error={error}
                hasSelection={!!selectedItem}
                searchView={searchView}
                onClose={handleClose}
                onDismissError={clearError}
                onTab={(tab) => (tab === 'search' ? setActiveTab(TAB_SEARCH) : selectedItem && setActiveTab(TAB_EDIT))}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} uniqueKey="furni-editor" className="octane-furni-editor w-195 h-150 min-w-180 min-h-140">
                <OctaneCardHeaderView headerText={localizeWithFallback('octane.furni_editor.furni_editor', 'Furni Editor')} onCloseClick={handleClose} />
                <OctaneCardTabsView>
                    <OctaneCardTabsItemView isActive={activeTab === TAB_SEARCH} onClick={() => setActiveTab(TAB_SEARCH)}>
                        {localizeWithFallback('octane.furni_editor.search', 'Search')}
                    </OctaneCardTabsItemView>
                    <OctaneCardTabsItemView isActive={activeTab === TAB_EDIT} onClick={() => selectedItem && setActiveTab(TAB_EDIT)}>
                        {localizeWithFallback('octane.furni_editor.edit', 'Edit')}
                    </OctaneCardTabsItemView>
                </OctaneCardTabsView>
                <OctaneCardContentView>
                    {error && (
                        <div className="bg-[#f8d7da] border border-[#f5c6cb] rounded p-2 text-[#721c24] text-xs mb-1 flex justify-between items-center">
                            <span>{error}</span>
                            <BaseButton
                                aria-label={localizeWithFallback('octane.furni_editor.dismiss_error', 'dismiss error')}
                                className="cursor-pointer font-bold"
                                onClick={clearError}
                            >
                                x
                            </BaseButton>
                        </div>
                    )}

                    {activeTab === TAB_SEARCH && searchView}

                    {activeTab === TAB_EDIT && editView}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
