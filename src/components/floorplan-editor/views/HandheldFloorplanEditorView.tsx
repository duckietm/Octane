import { CreateLinkEvent } from '@octane/renderer';
import { type Dispatch, type FC, useState } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../api';
import { DraggableWindow } from '../../../common/draggable-window';
import { HandheldActionBar, HandheldCheckRow, HandheldPageButton } from '../../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import type { StrokeEvents } from '../hooks/useTool';
import { serializeTilemap } from '../state/encoding';
import { localizeOr } from '../state/localize';
import type { FloorplanAction, FloorplanState } from '../state/types';
import { FloorplanAirPreview } from './FloorplanAirPreview';
import { FloorplanCanvasSVG } from './FloorplanCanvasSVG';
import { FloorplanHeightPicker } from './FloorplanHeightPicker';
import { useFloorplanText } from './FloorplanImportExport';
import { FloorplanEntryDirection, FloorplanThicknessSelect } from './FloorplanOptionsPanel';
import { FloorplanToolbar } from './FloorplanToolbar';
import { FloorplanWallHeightControl } from './FloorplanWallHeightControl';

type PageId = 'plan' | 'room' | 'text';

export interface HandheldFloorplanEditorViewProps {
    state: FloorplanState;
    dispatch: Dispatch<FloorplanAction>;
    stroke: StrokeEvents;
    areaText: string;
    canUndo: boolean;
    canRedo: boolean;
    onUndo: () => void;
    onRedo: () => void;
    panMode: boolean;
    setPanMode: (next: boolean) => void;
    liveSync: boolean;
    setLiveSync: (next: boolean) => void;
    /** Sends a plan, written the way the server reads it. */
    onSave: (tilemap: string) => void;
    onRevert: () => void;
    onClose: () => void;
    /** The plan as the room last sent it. */
    receivedTilemap: () => string;
}

/** The plan as text, a page of its own on a phone; Load shows the plan it made. */
const HandheldFloorplanTextPage: FC<Pick<HandheldFloorplanEditorViewProps, 'state' | 'dispatch' | 'onSave' | 'receivedTilemap'> & { onLoaded: () => void }> = ({
    state,
    dispatch,
    onSave,
    receivedTilemap,
    onLoaded
}) => {
    const text = useFloorplanText({ state, dispatch, onSaveFromText: onSave, onRevertText: receivedTilemap });

    return (
        <NativeTextTree>
            <div className="octane-handheld-floorplan__page is-text">
                <textarea
                    aria-label={text.label}
                    autoCapitalize="none"
                    autoCorrect="off"
                    className="octane-handheld-floorplan__text"
                    spellCheck={false}
                    value={text.raw}
                    wrap="off"
                    onChange={(event) => text.setRaw(event.target.value)}
                />
            </div>
            <HandheldActionBar className="octane-handheld-floorplan__actions">
                <HandheldPageButton testId="import-revert" onClick={text.revert}>
                    {localizeWithFallback('octane.floorplan_editor.revert', 'Revert')}
                </HandheldPageButton>
                <HandheldPageButton
                    testId="import-load"
                    onClick={() => {
                        text.load();
                        onLoaded();
                    }}
                >
                    {text.loadLabel}
                </HandheldPageButton>
                <HandheldPageButton testId="import-save" tone="primary" onClick={text.save}>
                    {text.saveLabel}
                </HandheldPageButton>
            </HandheldActionBar>
        </NativeTextTree>
    );
};

/**
 * The floor plan editor on a phone (HandheldFloorplan.css): the plan with its tools, the door, walls and preview, and the plan as text
 * are the tabs of one sheet that can be put aside to look at the room. FloorplanEditorPanel keeps the plan, the packets and the live
 * preview. The plan stays mounted under the other pages, so its zoom and place are kept.
 */
export const HandheldFloorplanEditorView: FC<HandheldFloorplanEditorViewProps> = (props) => {
    const { state, dispatch, stroke, areaText, canUndo, canRedo, onUndo, onRedo, panMode, setPanMode, liveSync, setLiveSync, onSave, onRevert, onClose } =
        props;
    const [page, setPage] = useState<PageId>('plan');
    const title = LocalizeText('floor.plan.editor.title');

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet handheldPeek={{ label: title }} uniqueKey="floorpan-editor">
                <HandheldSheetFrame
                    activeTab={page}
                    className="octane-handheld-floorplan"
                    icon="icon-set-tile"
                    tabs={[
                        { id: 'plan', label: localizeOr('floor.plan.editor.draw.mode', 'Draw') },
                        { id: 'room', label: localizeOr('floor.plan.editor.room.options', 'Door and walls') },
                        { id: 'text', label: LocalizeText('floor.plan.editor.import.export') }
                    ]}
                    tabsLabel={title}
                    title={title}
                    onClose={onClose}
                    onTab={(id) => setPage(id as PageId)}
                >
                    <div className="octane-handheld-floorplan__page is-plan" hidden={page !== 'plan'}>
                        <div className="octane-handheld-floorplan__tools">
                            <FloorplanToolbar
                                canRedo={canRedo}
                                canUndo={canUndo}
                                dispatch={dispatch}
                                panMode={panMode}
                                setPanMode={setPanMode}
                                state={state}
                                onRedo={onRedo}
                                onUndo={onUndo}
                            />
                            <div className="octane-handheld-floorplan__line">
                                <span>
                                    {localizeOr('floor.plan.editor.tile.height', localizeWithFallback('octane.floorplan_editor.set_height', 'Set height'))}
                                </span>
                                <span className="fp-badge is-brush" data-testid="brush-height-badge">
                                    {state.brush.h}
                                </span>
                                <span className="octane-handheld-floorplan__area" data-testid="floorplan-area">
                                    {areaText}
                                </span>
                            </div>
                            <FloorplanHeightPicker selectedH={state.brush.h} onSelect={(h) => dispatch({ type: 'BRUSH_SET', h })} />
                        </div>
                        <FloorplanCanvasSVG dispatch={dispatch} panMode={panMode} state={state} stroke={stroke} />
                    </div>
                    {page === 'room' && (
                        <div className="octane-handheld-floorplan__page is-room">
                            <div className="octane-handheld-floorplan__card">
                                <FloorplanEntryDirection dispatch={dispatch} state={state} />
                            </div>
                            <div className="octane-handheld-floorplan__card">
                                <FloorplanThicknessSelect dispatch={dispatch} part="wall" state={state} />
                                <FloorplanThicknessSelect dispatch={dispatch} part="floor" state={state} />
                                <FloorplanWallHeightControl dispatch={dispatch} state={state} />
                            </div>
                            <HandheldCheckRow
                                checked={liveSync}
                                hint={localizeWithFallback(
                                    'octane.floorplan_editor.local_in_room_preview_while_drawing',
                                    'Local in-room preview while drawing (does not save to server)'
                                )}
                                label={
                                    liveSync
                                        ? localizeWithFallback('octane.floorplan_editor.live_preview_on', 'Live preview ON')
                                        : localizeWithFallback('octane.floorplan_editor.live_preview_off', 'Live preview OFF')
                                }
                                testId="floorplan-live-sync"
                                onChange={setLiveSync}
                            />
                            <HandheldCheckRow
                                checked={state.pickUpBlocking}
                                hint={localizeWithFallback(
                                    'octane.floorplan_editor.on_save_pick_up_furniture_blocking',
                                    "On save: pick up furniture blocking the new floor plan and return it to its owner's inventory"
                                )}
                                label={
                                    state.pickUpBlocking
                                        ? localizeWithFallback('octane.floorplan_editor.pick_up_blocking_furni_on', 'Pick up blocking furni ON')
                                        : localizeWithFallback('octane.floorplan_editor.pick_up_blocking_furni_off', 'Pick up blocking furni OFF')
                                }
                                testId="floorplan-auto-pickup"
                                onChange={(value) => dispatch({ type: 'SET_PICK_UP_BLOCKING', value })}
                            />
                            <div className="octane-handheld-floorplan__card is-preview">
                                <span className="octane-handheld-floorplan__caption">{localizeOr('floor.plan.editor.preview', 'Preview')}</span>
                                <FloorplanAirPreview state={state} />
                            </div>
                            <HandheldPageButton onClick={() => CreateLinkEvent('habbopages/builders-club/info')}>
                                {localizeWithFallback('help.button.tooltip', 'Help')}
                            </HandheldPageButton>
                        </div>
                    )}
                    {page === 'text' ? (
                        <HandheldFloorplanTextPage
                            dispatch={dispatch}
                            receivedTilemap={props.receivedTilemap}
                            state={state}
                            onLoaded={() => setPage('plan')}
                            onSave={onSave}
                        />
                    ) : (
                        <HandheldActionBar className="octane-handheld-floorplan__actions">
                            <HandheldPageButton testId="floorplan-revert" onClick={onRevert}>
                                {LocalizeText('floor.plan.editor.reload')}
                            </HandheldPageButton>
                            <HandheldPageButton testId="floorplan-save" tone="primary" onClick={() => onSave(serializeTilemap(state.tiles))}>
                                {LocalizeText('floor.plan.editor.save')}
                            </HandheldPageButton>
                        </HandheldActionBar>
                    )}
                </HandheldSheetFrame>
            </DraggableWindow>
        </NativeTextTree>
    );
};
