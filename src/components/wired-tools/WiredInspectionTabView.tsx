import { useState } from 'react';
import { GetConfigurationValue, LocalizeText, localizeWithFallback } from '../../api';
import wiredGlobalPlaceholderImage from '../../assets/images/wiredtools/wired_global_placeholder.png';
import { Button, LayoutAvatarImageView, LayoutPetImageView, LayoutRoomObjectImageView, Text } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { Checkbox } from '../../common/Checkbox';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Hint } from '../../common/Tooltip';
import { INSPECTION_ELEMENTS } from './WiredCreatorTools.constants';
import { wiredSourceTypeLabelKey } from './WiredCreatorTools.helpers';
import type { InspectionFurniSelection, InspectionUserSelection } from './WiredCreatorTools.types';
import { WiredGiveVariableForm } from './WiredGiveVariableForm';
import type { WiredGiveVariable, WiredObjectVariableRow } from './WiredInspectionRows.helpers';
import { WiredMenuLoading } from './WiredMenuLoading';
import { WiredVariableTable } from './WiredVariableTable';
import { useWiredCreatorToolsUiStore } from './wiredCreatorToolsUiStore';

export interface WiredInspectionTabViewProps {
    selectedFurni: InspectionFurniSelection | null;
    selectedUser: InspectionUserSelection | null;
    roomId: number | null;
    previewRevision?: number;
    previewPlaceholder: string;

    keepSelected: boolean;
    onKeepSelectedChange: (next: boolean) => void;

    /** The server has not answered about the object yet. */
    isLoading: boolean;
    objectKey: string;
    rows: WiredObjectVariableRow[];
    selectedVariableId: string;
    onSelectVariable: (id: string) => void;
    onChangeValue: (row: WiredObjectVariableRow, text: string) => void;

    giveVariables: WiredGiveVariable[];
    canGive: boolean;
    onGive: (variable: WiredGiveVariable, value: number) => void;
    canRemove: boolean;
    onRemove: () => void;

    /** AIR "highlight_wired_btn": the wired boxes that pick the inspected furni. */
    canHighlightWireds?: boolean;
    isHighlightingWireds?: boolean;
    onToggleHighlightWireds?: () => void;
}

/**
 * The "Inspection" tab of the Wired creator tools: what is inspected with its picture, the variables it has, and
 * Remove / Give under them. All data and changes come from `useWiredInspectionTab`.
 */
export const WiredInspectionTabView = (props: WiredInspectionTabViewProps) => {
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
        onToggleHighlightWireds
    } = props;
    const inspectionType = useWiredCreatorToolsUiStore((s) => s.inspectionType);
    const setInspectionType = useWiredCreatorToolsUiStore((s) => s.setInspectionType);
    const [givingTo, setGivingTo] = useState('');
    const isGiveOpen = canGive && givingTo === objectKey;

    return (
        <NativeTextTree>
            <div className="relative p-3 min-h-90 flex gap-4">
                <div className="w-36.25 shrink-0 flex flex-col gap-2">
                    <div className="flex flex-col gap-1">
                        <Text bold>{localizeWithFallback('wiredmenu.inspection.type', 'Element type:')}</Text>
                        <div className="flex gap-1">
                            {INSPECTION_ELEMENTS.map((element) => (
                                <Hint key={element.key} content={localizeWithFallback(wiredSourceTypeLabelKey(element.key), element.label)}>
                                    <BaseButton
                                        aria-label={localizeWithFallback(wiredSourceTypeLabelKey(element.key), element.label)}
                                        type="button"
                                        className={`w-10.5 h-9.5 rounded border flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,.7)] ${inspectionType === element.key ? 'border-[#222] bg-[#d9d6cf]' : 'border-[#7f7f7f] bg-[#ece9e1]'}`}
                                        onClick={() => setInspectionType(element.key)}
                                    >
                                        <img alt="" className="w-auto h-auto max-w-5.5 max-h-5.5 object-contain" src={element.icon} />
                                    </BaseButton>
                                </Hint>
                            ))}
                        </div>
                    </div>
                    <div className="flex flex-col gap-1">
                        <Text bold>{localizeWithFallback('wiredmenu.inspection.preview', 'Preview:')}</Text>
                        <div className="relative h-56 rounded border border-[#c0bdb4] bg-[#d7d7d7] overflow-hidden">
                            {inspectionType === 'furni' && selectedFurni && roomId !== null && (
                                <div className="absolute inset-0 flex items-center justify-center p-3">
                                    <LayoutRoomObjectImageView
                                        key={`${selectedFurni.objectId}-${previewRevision ?? 0}`}
                                        category={selectedFurni.category}
                                        room={{ width: 143, height: 222 }}
                                        objectId={selectedFurni.objectId}
                                        roomId={roomId}
                                    />
                                </div>
                            )}
                            {inspectionType === 'user' && selectedUser && (
                                <div className="absolute inset-0 flex items-center justify-center p-3">
                                    {selectedUser.kind === 'pet' ? (
                                        <LayoutPetImageView direction={2} figure={selectedUser.figure} posture={selectedUser.posture} />
                                    ) : (
                                        <LayoutAvatarImageView direction={2} figure={selectedUser.figure} />
                                    )}
                                </div>
                            )}
                            {inspectionType === 'global' && (
                                <div className="absolute inset-0 flex items-center justify-center p-3">
                                    <img
                                        alt={localizeWithFallback('octane.wired_tools.global_placeholder', 'Global placeholder')}
                                        className="max-w-full max-h-full object-contain"
                                        src={wiredGlobalPlaceholderImage}
                                    />
                                </div>
                            )}
                            {((inspectionType === 'furni' && !selectedFurni) ||
                                (inspectionType === 'user' && !selectedUser) ||
                                inspectionType === 'global') && (
                                <div
                                    className={`absolute inset-0 flex items-center justify-center px-3 text-center text-[#666] text-[12px] ${inspectionType === 'global' ? 'hidden' : ''}`}
                                >
                                    {previewPlaceholder}
                                </div>
                            )}
                            {inspectionType === 'furni' && (
                                <Hint content={LocalizeText('wiredmenu.inspection.highlight_wireds')}>
                                    <BaseButton
                                        aria-label={LocalizeText('wiredmenu.inspection.highlight_wireds')}
                                        aria-pressed={isHighlightingWireds}
                                        className={`absolute top-1.5 right-1.5 w-6.25 h-6.5 rounded border flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,.7)] disabled:opacity-50 disabled:cursor-default ${isHighlightingWireds ? 'border-[#222] bg-[#d9d6cf]' : 'border-[#7f7f7f] bg-[#ece9e1]'}`}
                                        disabled={!canHighlightWireds}
                                        type="button"
                                        onClick={onToggleHighlightWireds}
                                    >
                                        <img
                                            alt=""
                                            className="[image-rendering:pixelated]"
                                            draggable={false}
                                            src={GetConfigurationValue<string>('catalog.asset.icon.url', '').replace('%name%', '80')}
                                        />
                                    </BaseButton>
                                </Hint>
                            )}
                        </div>
                    </div>
                    <label className="flex items-center gap-2 text-[12px] text-[#111]">
                        <Checkbox
                            checked={keepSelected && inspectionType !== 'global'}
                            className="mt-0"
                            disabled={inspectionType === 'global'}
                            onCheckedChange={(nextChecked) => onKeepSelectedChange(nextChecked)}
                        />
                        <span>{localizeWithFallback('wiredmenu.inspection.pin', 'Keep selected')}</span>
                    </label>
                </div>
                <div className="min-w-0 grow flex flex-col gap-2">
                    <div className="flex flex-col gap-1 grow min-h-0">
                        <Text bold>{localizeWithFallback('wiredmenu.inspection.variables', 'Variables:')}</Text>
                        <WiredVariableTable
                            className="octane-wired-inspection__table"
                            objectKey={objectKey}
                            rows={rows}
                            selectedId={selectedVariableId}
                            onChangeValue={onChangeValue}
                            onSelect={onSelectVariable}
                        />
                    </div>
                    <div className="relative flex justify-between gap-2">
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
                </div>
                {isLoading && <WiredMenuLoading />}
            </div>
        </NativeTextTree>
    );
};
