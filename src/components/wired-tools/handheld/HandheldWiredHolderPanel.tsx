import { type FC, useState } from 'react';
import { localizeWithFallback } from '../../../api';
import { WiredGiveVariableForm } from '../WiredGiveVariableForm';
import type { WiredVariableHolderPanelViewProps } from '../WiredVariableHolderPanelView';
import { HandheldWiredButton, HandheldWiredCard, HandheldWiredEmpty, HandheldWiredPage } from './HandheldWiredParts';
import { HandheldWiredVariableRows } from './HandheldWiredVariableRows';

/**
 * A holder of a variable on a phone (opened by "Manage" in the variable management): a page beside the holders on
 * its side, over them upright. Who the holder is (picture and lines), its variables as rows that open their value
 * for editing with Save / Cancel (the desktop edits after a double click), then Remove / Give variable, Give opening
 * its form as a card. Every value and write is the desktop panel's.
 */
export const HandheldWiredHolderPanel: FC<WiredVariableHolderPanelViewProps> = (props) => {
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
        uniqueKey = 'wired-variable-management-entry'
    } = props;
    const [givingTo, setGivingTo] = useState('');
    const isGiveOpen = canGive && givingTo === objectKey;

    return (
        <HandheldWiredPage
            side
            actions={
                <>
                    {!!onHelp && <HandheldWiredButton onClick={onHelp}>{localizeWithFallback('generic.help', 'Help')}</HandheldWiredButton>}
                    <HandheldWiredButton testId="wired-holder-refresh" onClick={onRefresh}>
                        {localizeWithFallback('wiredmenu.list_view.refresh', 'Refresh')}
                    </HandheldWiredButton>
                </>
            }
            title={title}
            uniqueKey={uniqueKey}
            onClose={onClose}
        >
            {!!warningText && <div className="octane-handheld-wired__note">{warningText}</div>}
            <HandheldWiredCard title={localizeWithFallback('wiredmenu.variable_management_detail.holder_info', 'Holder info:')}>
                <div className="octane-handheld-wired__holder-row">
                    <div className="octane-handheld-wired__preview">{preview}</div>
                    <div className="octane-handheld-wired__holder-text">
                        {infoLines.map((line, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: the lines of the holder's description in reading order, and two can read the same
                            <div key={`${line}-${index}`} className="octane-handheld-wired__line">
                                {line}
                            </div>
                        ))}
                    </div>
                </div>
            </HandheldWiredCard>
            {status}
            <HandheldWiredCard title={variablesTitle}>
                {isLoading && !rows.length ? (
                    <HandheldWiredEmpty>{localizeWithFallback('wiredmenu.title.loading', 'Loading...')}</HandheldWiredEmpty>
                ) : (
                    <HandheldWiredVariableRows objectKey={objectKey} rows={rows} selectedId={selectedId} onChangeValue={onChangeValue} onSelect={onSelect} />
                )}
            </HandheldWiredCard>
            {extraActions}
            {isGiveOpen && <WiredGiveVariableForm variables={giveVariables} onClose={() => setGivingTo('')} onGive={onGive} />}
            <div className="octane-handheld-wired__bar is-sticky">
                <HandheldWiredButton disabled={!canRemove} testId="wired-holder-remove" onClick={onRemove}>
                    {localizeWithFallback('wiredmenu.inspection.delete', 'Remove variable')}
                </HandheldWiredButton>
                <HandheldWiredButton
                    disabled={!canGive}
                    pressed={isGiveOpen}
                    testId="wired-holder-give"
                    onClick={() => setGivingTo(isGiveOpen ? '' : objectKey)}
                >
                    {localizeWithFallback('wiredmenu.inspection.add', 'Give variable')}
                </HandheldWiredButton>
            </div>
        </HandheldWiredPage>
    );
};
