import { type ReactNode, useId, useState } from 'react';
import { localizeWithFallback } from '../../api';
import { HANDHELD_MIN_FRAME_SCALE } from '../../api/handheld/handheldWindowFit';
import { Button, DraggableWindowPosition, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../common';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';
import { HandheldWiredHolderPanel } from './handheld/HandheldWiredHolderPanel';
import { WiredGiveVariableForm } from './WiredGiveVariableForm';
import type { WiredGiveVariable, WiredObjectVariableRow } from './WiredInspectionRows.helpers';
import { WiredMenuLoading } from './WiredMenuLoading';
import { WiredVariableTable } from './WiredVariableTable';

export interface WiredVariableHolderPanelViewProps {
    title: string;
    warningText: string;
    onRefresh: () => void;
    onClose: () => void;
    /** Opens the window's help page. */
    onHelp?: () => void;
    preview: ReactNode;
    infoLines: string[];
    variablesTitle: string;
    /** The holder: another one's values never flash as a change. */
    objectKey: string;
    rows: WiredObjectVariableRow[];
    selectedId: string;
    onSelect: (id: string) => void;
    onChangeValue: (row: WiredObjectVariableRow, text: string) => void;
    isLoading?: boolean;
    giveVariables: WiredGiveVariable[];
    canGive: boolean;
    onGive: (variable: WiredGiveVariable, value: number) => void;
    canRemove: boolean;
    onRemove: () => void;
    status?: ReactNode;
    extraActions?: ReactNode;
    uniqueKey?: string;
    offsetLeft?: number;
    offsetTop?: number;
}

/**
 * The holder detail window of the creator tools: who the holder is, the variables they hold with
 * inline value editing, and remove / give. Pure view; the caller owns the data and the writes.
 */
export const WiredVariableHolderPanelView = (props: WiredVariableHolderPanelViewProps) => {
    const isHandheld = useIsHandheld();
    const [givingTo, setGivingTo] = useState('');
    const infoId = useId();

    // A phone shows the holder as a page of the sheet, with the same data and writes.
    if (isHandheld) return <HandheldWiredHolderPanel {...props} />;

    const {
        title,
        warningText,
        onRefresh,
        onClose,
        onHelp,
        preview,
        infoLines,
        variablesTitle,
        objectKey,
        rows,
        selectedId,
        onSelect,
        onChangeValue,
        isLoading = false,
        giveVariables,
        canGive,
        onGive,
        canRemove,
        onRemove,
        status = null,
        extraActions = null,
        uniqueKey = 'wired-variable-management-entry',
        offsetLeft = 890,
        offsetTop = 110
    } = props;
    const isGiveOpen = canGive && givingTo === objectKey;

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldScale={HANDHELD_MIN_FRAME_SCALE}
                className="octane-wired-menu octane-wired-holder is-resizable"
                theme="primary-slim"
                uniqueKey={uniqueKey}
                windowPosition={DraggableWindowPosition.TOP_LEFT}
                offsetLeft={offsetLeft}
                offsetTop={offsetTop}
            >
                <OctaneCardHeaderView headerText={title} isInfoToHabboPages={!!onHelp} onClickInfoHabboPages={onHelp} onCloseClick={onClose} />
                <OctaneCardContentView className="octane-wired-holder__content" overflow="hidden">
                    <div className="octane-wired-holder__top">
                        <div className="octane-wired-logs__info octane-wired-holder__info">
                            <p className="m-0 w-full">{warningText}</p>
                        </div>
                        <Button variant="secondary" onClick={onRefresh}>
                            {localizeWithFallback('wiredmenu.list_view.refresh', 'Refresh')}
                        </Button>
                    </div>
                    <div className="octane-wired-holder__section">
                        <label className="font-bold" htmlFor={infoId}>
                            {localizeWithFallback('wiredmenu.variable_management_detail.holder_info', 'Holder info:')}
                        </label>
                        <div className="octane-wired-holder__holder">
                            <div className="octane-wired-holder__preview">{preview}</div>
                            <textarea readOnly className="octane-wired-holder__lines" id={infoId} spellCheck={false} value={infoLines.join('\n')} wrap="off" />
                        </div>
                    </div>
                    {status}
                    <div className="octane-wired-holder__section is-variables">
                        <b>{variablesTitle}</b>
                        <WiredVariableTable
                            className="octane-wired-holder__table"
                            objectKey={objectKey}
                            rows={rows}
                            selectedId={selectedId}
                            onChangeValue={onChangeValue}
                            onSelect={onSelect}
                        />
                    </div>
                    {extraActions}
                    <div className="octane-wired-holder__buttons">
                        {isGiveOpen && (
                            <WiredGiveVariableForm className="is-bubble" variables={giveVariables} onClose={() => setGivingTo('')} onGive={onGive} />
                        )}
                        <Button disabled={!canRemove} variant="secondary" onClick={onRemove}>
                            {localizeWithFallback('wiredmenu.inspection.delete', 'Remove variable')}
                        </Button>
                        <Button data-wired-give-toggle disabled={!canGive} variant="secondary" onClick={() => setGivingTo(isGiveOpen ? '' : objectKey)}>
                            {localizeWithFallback('wiredmenu.inspection.add', 'Give variable')}
                        </Button>
                    </div>
                    {isLoading && <WiredMenuLoading />}
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
