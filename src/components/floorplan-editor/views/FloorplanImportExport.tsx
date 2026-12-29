import { type Dispatch, type FC, useState } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../api';
import { OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../common';
import { BaseButton } from '../../../common/BaseButton';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { normalizeTilemapText, serializeTilemap } from '../state/encoding';
import { localizeOr } from '../state/localize';
import type { FloorplanAction, FloorplanState } from '../state/types';

type Props = {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
    onClose: () => void;
    onSaveFromText: (raw: string) => void;
    onRevertText: () => string;
};

/** The plan as text, for AIR's window and for the page on a phone: load it into the editor, save it as it stands, or take the room's back. */
export const useFloorplanText = ({ state, dispatch, onSaveFromText, onRevertText }: Omit<Props, 'onClose'>) => {
    const [raw, setRaw] = useState(() => serializeTilemap(state.tiles));

    return {
        raw,
        setRaw,
        label: LocalizeText('floor.plan.editor.import.export'),
        revertLabel: localizeOr('floor.plan.editor.revert.to.last.received.map', localizeWithFallback('octane.floorplan_editor.revert', 'Revert')),
        loadLabel: localizeWithFallback('octane.floorplan_editor.load', 'Load'),
        saveLabel: LocalizeText('floor.plan.editor.save'),
        load: () => dispatch({ type: 'IMPORT_STRING', raw: normalizeTilemapText(raw), source: 'local' }),
        save: () => onSaveFromText(normalizeTilemapText(raw)),
        revert: () => setRaw(onRevertText())
    };
};

/** AIR's import / export window (379x374, frame 0x418db0). It stays open after a save; Load is Octane's own. */
export const FloorplanImportExport: FC<Props> = ({ onClose, ...props }) => {
    const text = useFloorplanText(props);

    return (
        <NativeTextTree>
            <OctaneCardView uniqueKey="floorplan-import-export" theme="primary-slim" className="w-94.75 h-93.5" classNames={['octane-floorplan-text-window']}>
                <OctaneCardHeaderView headerText={text.label} onCloseClick={onClose} />
                <OctaneCardContentView overflow="hidden" className="flex flex-col">
                    <textarea
                        aria-label={text.label}
                        className="fp-text-data has-classic-scrollbar"
                        spellCheck={false}
                        value={text.raw}
                        wrap="off"
                        onChange={(e) => text.setRaw(e.target.value)}
                    />
                    <div className="fp-text-buttons">
                        <BaseButton className="fp-btn is-grey" data-testid="import-revert" onClick={text.revert}>
                            {text.revertLabel}
                        </BaseButton>
                        <BaseButton
                            className="fp-btn is-grey is-end"
                            data-testid="import-load"
                            onClick={() => {
                                text.load();
                                onClose();
                            }}
                        >
                            {text.loadLabel}
                        </BaseButton>
                        <BaseButton className="fp-btn is-grey" data-testid="import-save" onClick={text.save}>
                            {text.saveLabel}
                        </BaseButton>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
