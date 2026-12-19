import { FurnitureType, type IWiredContractItemType } from '@octane/renderer';
import { type FC, useState } from 'react';
import { LocalizeText } from '../../../../api';
import {
    type IWiredContractCandidate,
    WIRED_CONTRACT_COIN,
    WIRED_CONTRACT_FURNI,
    WIRED_CONTRACT_MAX_COINS,
    WIRED_CONTRACT_SEARCH_MAX,
    wiredContractItemKey
} from '../../../../api/wired/WiredContract';
import { LayoutFurniIconImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NumberInput } from '../../../../common/NumberInput';
import { Radio } from '../../../../common/Radio';
import { HandheldContractChoice, HandheldContractSection, HandheldContractSheet } from './HandheldWiredContractEditorView';

/** Rows of the phone list are 52 px; only the rows in view (and a few around them) are drawn, as on the desktop. */
export const HANDHELD_CONTRACT_ROW_HEIGHT = 52;
const VISIBLE_ROWS = 14;

export interface HandheldWiredContractElementEditorViewProps {
    title: string;
    canWrite: boolean;
    type: number;
    amount: string;
    selected: IWiredContractItemType | null;
    selectedCandidate: IWiredContractCandidate | null;
    query: string;
    /** The furni the search leaves, in the desktop's order. */
    filtered: IWiredContractCandidate[];
    onType: (type: number) => void;
    onAmount: (amount: string) => void;
    onQuery: (query: string) => void;
    onSelect: (itemType: IWiredContractItemType) => void;
    onSave: () => void;
    onClose: () => void;
}

/**
 * AIR AddEditContractElement on a phone: the element type as two 44 px rows, the amount as a 16 px number field, then
 * the item type selection (furni code, search, the furni as 52 px rows with name, code and placement, and the row
 * count), Ready / Cancel at the bottom. Validation, the alert and the node it makes are WiredContractElementEditorView's.
 */
export const HandheldWiredContractElementEditorView: FC<HandheldWiredContractElementEditorViewProps> = (props) => {
    const { title, canWrite, type, amount, selected, selectedCandidate, query, filtered } = props;
    const [scrollTop, setScrollTop] = useState(0);
    const first = Math.max(0, Math.floor(scrollTop / HANDHELD_CONTRACT_ROW_HEIGHT) - 2);
    const visible = filtered.slice(first, first + VISIBLE_ROWS);
    const selectedKey = wiredContractItemKey(selected);

    return (
        <HandheldContractSheet
            className="is-element"
            saveDisabled={!canWrite}
            title={title}
            uniqueKey="wired-contract-element"
            onClose={props.onClose}
            onSave={props.onSave}
        >
            <fieldset className="octane-handheld-staff-contract__editable" disabled={!canWrite}>
                <div className="octane-handheld-staff-contract__element-top">
                    <HandheldContractSection title={LocalizeText('wiredcontracts.element.type')}>
                        {[WIRED_CONTRACT_COIN, WIRED_CONTRACT_FURNI].map((value) => (
                            <HandheldContractChoice key={value} label={LocalizeText(`wiredcontracts.element.type.${value}`)}>
                                <Radio checked={type === value} name="wired-contract-element-type-phone" onCheckedChange={() => props.onType(value)} />
                            </HandheldContractChoice>
                        ))}
                    </HandheldContractSection>
                    <HandheldContractSection title={LocalizeText('wiredcontracts.element.amount')}>
                        <NumberInput
                            aria-label={LocalizeText('wiredcontracts.element.amount')}
                            className="octane-handheld-staff__input"
                            max={WIRED_CONTRACT_MAX_COINS}
                            min={1}
                            value={amount}
                            onChange={(event) => props.onAmount(event.target.value)}
                        />
                    </HandheldContractSection>
                </div>
                <HandheldContractSection
                    disabled={type !== WIRED_CONTRACT_FURNI}
                    headerOption={
                        selected && (
                            <span className="octane-handheld-staff-contract__selected-icon">
                                <LayoutFurniIconImageView
                                    extraData={selected.legacyPosterId}
                                    productClassId={selected.typeId}
                                    productType={selected.isWallItem ? FurnitureType.WALL : FurnitureType.FLOOR}
                                />
                            </span>
                        )
                    }
                    title={LocalizeText('wiredcontracts.element.itemtype.selection')}
                >
                    <label className="octane-handheld-staff-contract__named">
                        <span>{LocalizeText('wiredcontracts.element.itemtype.furni_code')}</span>
                        <input
                            readOnly
                            aria-label={LocalizeText('wiredcontracts.element.itemtype.furni_code')}
                            className="octane-handheld-staff__input"
                            placeholder={LocalizeText('wiredcontracts.element.itemtype.furni_code.placeholder')}
                            type="text"
                            value={selectedCandidate?.code ?? ''}
                        />
                    </label>
                    <label className="octane-handheld-staff-contract__named">
                        <span>{LocalizeText('wiredcontracts.element.itemtype.search')}</span>
                        <input
                            aria-label={LocalizeText('wiredcontracts.element.itemtype.search')}
                            className="octane-handheld-staff__input"
                            maxLength={WIRED_CONTRACT_SEARCH_MAX}
                            type="search"
                            value={query}
                            onChange={(event) => {
                                props.onQuery(event.target.value);
                                setScrollTop(0);
                            }}
                        />
                    </label>
                    <div className="octane-handheld-staff-contract__items" onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}>
                        <div
                            aria-label={LocalizeText('wiredcontracts.element.itemtype.selection')}
                            role="listbox"
                            style={{ height: filtered.length * HANDHELD_CONTRACT_ROW_HEIGHT, position: 'relative' }}
                        >
                            {visible.map((candidate, index) => {
                                const key = wiredContractItemKey(candidate.itemType);

                                return (
                                    <BaseButton
                                        key={key}
                                        aria-selected={key === selectedKey}
                                        className="octane-handheld-staff-contract__item"
                                        role="option"
                                        style={{ top: (first + index) * HANDHELD_CONTRACT_ROW_HEIGHT }}
                                        type="button"
                                        onClick={() => props.onSelect(candidate.itemType)}
                                    >
                                        <span className="octane-handheld-staff-contract__item-name">{candidate.name}</span>
                                        <span className="octane-handheld-staff-contract__item-meta">
                                            <code>{candidate.code}</code>
                                            <span>
                                                {LocalizeText(
                                                    candidate.itemType.isWallItem ? 'inventory.filter.placement.wall' : 'inventory.filter.placement.floor'
                                                )}
                                            </span>
                                        </span>
                                    </BaseButton>
                                );
                            })}
                        </div>
                    </div>
                    <div className="octane-handheld-staff-contract__count">
                        {LocalizeText('wiredcontracts.element.show_count', ['amount'], [String(filtered.length)])}
                    </div>
                </HandheldContractSection>
            </fieldset>
        </HandheldContractSheet>
    );
};
