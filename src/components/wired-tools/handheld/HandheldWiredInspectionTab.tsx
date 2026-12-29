import { type FC, useState } from 'react';
import { GetConfigurationValue, localizeWithFallback } from '../../../api';
import wiredGlobalPlaceholderImage from '../../../assets/images/wiredtools/wired_global_placeholder.png';
import { LayoutAvatarImageView, LayoutPetImageView, LayoutRoomObjectImageView } from '../../../common';
import { Checkbox } from '../../../common/Checkbox';
import { INSPECTION_ELEMENTS } from '../WiredCreatorTools.constants';
import { wiredSourceTypeLabelKey } from '../WiredCreatorTools.helpers';
import type { InspectionElementType } from '../WiredCreatorTools.types';
import { WiredGiveVariableForm } from '../WiredGiveVariableForm';
import type { WiredInspectionTabViewProps } from '../WiredInspectionTabView';
import { useWiredCreatorToolsUiStore } from '../wiredCreatorToolsUiStore';
import { HandheldWiredButton, HandheldWiredCard, HandheldWiredChoices, HandheldWiredEmpty } from './HandheldWiredParts';
import { HandheldWiredVariableRows } from './HandheldWiredVariableRows';

export interface HandheldWiredInspectionTabProps extends WiredInspectionTabViewProps {
    /** Puts the sheet aside until a furni or user is tapped in the room. */
    onStartPicking: () => void;
}

/**
 * The inspection tab on a phone: the element type as chips, the inspected furni or user as a card (picture, name,
 * "Pick in room", highlight its wired, keep selected), its variables as finger-sized rows that open their value for
 * editing in place, and Remove / Give variable at the foot, Give opening its form as a card. Upright one column; on
 * its side the holder sits left of the variables. The data and every handler are the desktop tab's.
 */
export const HandheldWiredInspectionTab: FC<HandheldWiredInspectionTabProps> = (props) => {
    const {
        selectedFurni,
        selectedUser,
        roomId,
        previewRevision,
        previewPlaceholder,
        keepSelected,
        onKeepSelectedChange,
        isLoading,
        objectKey,
        rows,
        selectedVariableId,
        onSelectVariable,
        onChangeValue,
        giveVariables,
        canGive,
        onGive,
        canRemove,
        onRemove,
        canHighlightWireds = false,
        isHighlightingWireds = false,
        onToggleHighlightWireds,
        onStartPicking
    } = props;
    const inspectionType = useWiredCreatorToolsUiStore((s) => s.inspectionType);
    const setInspectionType = useWiredCreatorToolsUiStore((s) => s.setInspectionType);
    const [givingTo, setGivingTo] = useState('');
    const isGiveOpen = canGive && givingTo === objectKey;
    const holderName = inspectionType === 'furni' ? (selectedFurni?.info?.name ?? '') : inspectionType === 'user' ? (selectedUser?.name ?? '') : '';
    const hasHolder = (inspectionType === 'furni' && !!selectedFurni) || (inspectionType === 'user' && !!selectedUser);

    return (
        <div className="octane-handheld-wired__split" data-testid="wired-inspection">
            <div className="octane-handheld-wired__column is-side">
                <HandheldWiredChoices<InspectionElementType>
                    choices={INSPECTION_ELEMENTS.map((element) => ({
                        key: element.key,
                        label: localizeWithFallback(wiredSourceTypeLabelKey(element.key), element.label),
                        icon: element.icon
                    }))}
                    label={localizeWithFallback('wiredmenu.inspection.type', 'Element type:')}
                    value={inspectionType}
                    onChange={setInspectionType}
                />
                <HandheldWiredCard className="octane-handheld-wired__holder" testId="wired-holder">
                    <div className="octane-handheld-wired__holder-row">
                        <div className="octane-handheld-wired__preview">
                            {inspectionType === 'furni' && selectedFurni && roomId !== null && (
                                <LayoutRoomObjectImageView
                                    key={`${selectedFurni.objectId}-${previewRevision ?? 0}`}
                                    category={selectedFurni.category}
                                    objectId={selectedFurni.objectId}
                                    roomId={roomId}
                                />
                            )}
                            {inspectionType === 'user' &&
                                selectedUser &&
                                (selectedUser.kind === 'pet' ? (
                                    <LayoutPetImageView direction={2} figure={selectedUser.figure} posture={selectedUser.posture} />
                                ) : (
                                    <LayoutAvatarImageView direction={2} figure={selectedUser.figure} />
                                ))}
                            {inspectionType === 'global' && (
                                <img
                                    alt={localizeWithFallback('octane.wired_tools.global_placeholder', 'Global placeholder')}
                                    src={wiredGlobalPlaceholderImage}
                                />
                            )}
                        </div>
                        <div className="octane-handheld-wired__holder-text">
                            {hasHolder ? (
                                <div className="octane-handheld-wired__holder-name">{holderName}</div>
                            ) : (
                                inspectionType !== 'global' && <div className="octane-handheld-wired__holder-hint">{previewPlaceholder}</div>
                            )}
                            {inspectionType === 'global' && (
                                <div className="octane-handheld-wired__holder-name">{localizeWithFallback(wiredSourceTypeLabelKey('global'), 'Global')}</div>
                            )}
                            {inspectionType !== 'global' && (
                                <label className="octane-handheld-wired__check">
                                    <Checkbox checked={keepSelected} onCheckedChange={(nextChecked) => onKeepSelectedChange(nextChecked)} />
                                    <span>{localizeWithFallback('wiredmenu.inspection.pin', 'Keep selected')}</span>
                                </label>
                            )}
                        </div>
                    </div>
                    {inspectionType !== 'global' && (
                        <div className="octane-handheld-wired__actions">
                            <HandheldWiredButton disabled={keepSelected && hasHolder} testId="wired-pick" tone="primary" onClick={onStartPicking}>
                                {localizeWithFallback('octane.handheld.wired_tools.pick', 'Pick in room')}
                            </HandheldWiredButton>
                            {inspectionType === 'furni' && (
                                <HandheldWiredButton
                                    disabled={!canHighlightWireds}
                                    pressed={isHighlightingWireds}
                                    testId="wired-highlight-wireds"
                                    onClick={() => onToggleHighlightWireds?.()}
                                >
                                    <img
                                        alt=""
                                        draggable={false}
                                        src={(GetConfigurationValue<string>('catalog.asset.icon.url', '') ?? '').replace('%name%', '80')}
                                    />
                                    <span>{localizeWithFallback('octane.handheld.wired_tools.highlight_wireds', 'Show its wired')}</span>
                                </HandheldWiredButton>
                            )}
                        </div>
                    )}
                </HandheldWiredCard>
            </div>
            <div className="octane-handheld-wired__column">
                <HandheldWiredCard title={localizeWithFallback('wiredmenu.inspection.variables', 'Variables:')} testId="wired-inspection-variables">
                    {isLoading ? (
                        <HandheldWiredEmpty>{localizeWithFallback('wiredmenu.title.loading', 'Loading...')}</HandheldWiredEmpty>
                    ) : (
                        <HandheldWiredVariableRows
                            objectKey={objectKey}
                            rows={rows}
                            selectedId={selectedVariableId}
                            onChangeValue={onChangeValue}
                            onSelect={onSelectVariable}
                        />
                    )}
                </HandheldWiredCard>
                {isGiveOpen && <WiredGiveVariableForm variables={giveVariables} onClose={() => setGivingTo('')} onGive={onGive} />}
                <div className="octane-handheld-wired__bar is-sticky">
                    <HandheldWiredButton disabled={!canRemove} testId="wired-remove-variable" onClick={onRemove}>
                        {localizeWithFallback('wiredmenu.inspection.delete', 'Remove variable')}
                    </HandheldWiredButton>
                    <HandheldWiredButton
                        disabled={!canGive}
                        pressed={isGiveOpen}
                        testId="wired-give-variable"
                        onClick={() => setGivingTo(isGiveOpen ? '' : objectKey)}
                    >
                        {localizeWithFallback('wiredmenu.inspection.add', 'Give variable')}
                    </HandheldWiredButton>
                </div>
            </div>
        </div>
    );
};
