import type { IWiredContractContents, IWiredContractNode, IWiredContractRule } from '@octane/renderer';
import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../../../api';
import {
    WIRED_CONTRACT_COIN,
    WIRED_CONTRACT_EARNINGS,
    WIRED_CONTRACT_LAYOUTS,
    WIRED_CONTRACT_MAX_NODES,
    WIRED_CONTRACT_MAX_RULES,
    WIRED_CONTRACT_MODE_DONATION,
    WIRED_CONTRACT_MODE_SPECIFIC,
    WIRED_CONTRACT_PAYMENT,
    WIRED_CONTRACT_RECEIVE_TEXT_MAX,
    WIRED_CONTRACT_REWARD,
    WIRED_CONTRACT_REWARD_TEXT_MAX,
    wiredContractHasCreditNode
} from '../../../../api/wired/WiredContract';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { DraggableWindow } from '../../../../common/draggable-window/DraggableWindow';
import { HandheldActionBar, HandheldPageButton } from '../../../../common/handheld/HandheldPageParts';
import { HandheldSheetFrame } from '../../../../common/handheld/HandheldSheetFrame';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';

/**
 * The phone frame of the contract windows (HandheldStaffTools.css): a sheet in the wired tools' look whose content
 * scrolls and whose Ready / Cancel sit in a bar at the bottom, as AIR's FooterPreset does under the frame.
 */
export const HandheldContractSheet: FC<{
    uniqueKey: string;
    title: string;
    saveDisabled: boolean;
    className?: string;
    onSave: () => void;
    onClose: () => void;
    children?: ReactNode;
}> = ({ uniqueKey, title, saveDisabled, className = '', onSave, onClose, children }) => (
    <NativeTextTree>
        <DraggableWindow handheldSheet uniqueKey={uniqueKey}>
            <HandheldSheetFrame
                className={`octane-handheld-staff octane-handheld-staff-contract ${className}`.trim()}
                icon="icon-wired-tools"
                title={title}
                onClose={onClose}
            >
                <div className="octane-handheld-staff__scroll">{children}</div>
                <HandheldActionBar className="octane-handheld-staff-contract__actions">
                    <HandheldPageButton testId="wired-contract-cancel" onClick={onClose}>
                        {LocalizeText('cancel')}
                    </HandheldPageButton>
                    <HandheldPageButton disabled={saveDisabled} testId="wired-contract-ready" tone="primary" onClick={onSave}>
                        {LocalizeText('wiredfurni.ready')}
                    </HandheldPageButton>
                </HandheldActionBar>
            </HandheldSheetFrame>
        </DraggableWindow>
    </NativeTextTree>
);

/** A titled card of the sheet; a fieldset, so a section the desktop disables is disabled here too. */
export const HandheldContractSection: FC<{ title: string; disabled?: boolean; headerOption?: ReactNode; children?: ReactNode }> = ({
    title,
    disabled = false,
    headerOption = null,
    children
}) => (
    <fieldset className="octane-handheld-staff-contract__section" disabled={disabled}>
        <legend className="octane-handheld-staff-contract__section-title">
            <span>{title}</span>
            {headerOption}
        </legend>
        {children}
    </fieldset>
);

/** A radio (or check box) with its text as one 44 px row. */
export const HandheldContractChoice: FC<{ children: ReactNode; label: string }> = ({ children, label }) => (
    // biome-ignore lint/a11y/noLabelWithoutControl: the radio or check box is the child the caller passes in
    <label className="octane-handheld-staff-contract__choice">
        {children}
        <span>{label}</span>
    </label>
);

const CloseGlyph: FC = () => (
    <svg aria-hidden="true" viewBox="0 0 16 16">
        <path d="M4 4 L12 12 M12 4 L4 12" />
    </svg>
);

interface HandheldContractRuleProps {
    title: string;
    rule: IWiredContractRule;
    renderNodeIcon: (node: IWiredContractNode) => ReactNode;
    onEdit: (index: number | null) => void;
    onChange: (rule: IWiredContractRule) => void;
    onRemove?: () => void;
}

/** A trade rule: its title, up to five 56 px element tiles (tap to edit, x to remove) and the add tile. */
const HandheldContractRule: FC<HandheldContractRuleProps> = ({ title, rule, renderNodeIcon, onEdit, onChange, onRemove }) => (
    <div className="octane-handheld-staff-contract__rule" data-testid="wired-contract-rule">
        <div className="octane-handheld-staff-contract__rule-head">
            <span className="octane-handheld-staff-contract__rule-title">{title}</span>
            {onRemove && (
                <BaseButton
                    aria-label={LocalizeText('wiredcontracts.payment_rule', ['i'], [''])}
                    className="octane-handheld-staff-contract__remove-rule"
                    type="button"
                    onClick={onRemove}
                >
                    <CloseGlyph />
                </BaseButton>
            )}
        </div>
        <div className="octane-handheld-staff-contract__nodes">
            {rule.nodes.map((node, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: an element has no id and a rule can hold the same one twice; edit and remove address it by position
                <div key={index} className="octane-handheld-staff-contract__node">
                    <BaseButton
                        aria-label={LocalizeText('wiredcontracts.edit_element.title')}
                        className="octane-handheld-staff-contract__node-edit"
                        type="button"
                        onClick={() => onEdit(index)}
                    >
                        {renderNodeIcon(node)}
                        {(node.type === WIRED_CONTRACT_COIN || node.amount !== 1) && (
                            <span className="octane-handheld-staff-contract__quantity">{node.amount}</span>
                        )}
                    </BaseButton>
                    <BaseButton
                        aria-label={`${LocalizeText('wiredcontracts.edit_element.title')} x`}
                        className="octane-handheld-staff-contract__remove-node"
                        type="button"
                        onClick={() => onChange({ nodes: rule.nodes.filter((_unused, position) => position !== index) })}
                    >
                        <CloseGlyph />
                    </BaseButton>
                </div>
            ))}
            {rule.nodes.length < WIRED_CONTRACT_MAX_NODES && (
                <BaseButton
                    aria-label={LocalizeText('wiredcontracts.add_element.title')}
                    className="octane-handheld-staff-contract__add-node"
                    type="button"
                    onClick={() => onEdit(null)}
                >
                    <svg aria-hidden="true" viewBox="0 0 16 16">
                        <path d="M8 3 L8 13 M3 8 L13 8" />
                    </svg>
                </BaseButton>
            )}
        </div>
    </div>
);

export interface HandheldWiredContractEditorViewProps {
    title: string;
    draft: IWiredContractContents;
    canWrite: boolean;
    saving: boolean;
    /** The desktop's own element picture (coins, or the furni). */
    renderNodeIcon: (node: IWiredContractNode) => ReactNode;
    onPatch: (change: Partial<IWiredContractContents>) => void;
    onEditNode: (side: 'give' | 'get', rule: number, node: number | null) => void;
    onChangeRule: (side: 'give' | 'get', rule: number, next: IWiredContractRule) => void;
    onSetGive: (rules: IWiredContractRule[]) => void;
    onSave: () => void;
    onClose: () => void;
}

/**
 * The payment / trade / reward contract editor on a phone: the sections of AIR's PaymentContract / TradeContract /
 * RewardContract as cards in one sheet (mode, receive text, requirements with their element tiles, layout, the reward
 * popup and its earnings category), Ready / Cancel at the bottom. The draft, its rules and the save are the desktop
 * WiredContractEditorView's; an element opens the element editor (its phone twin) over the sheet.
 */
export const HandheldWiredContractEditorView: FC<HandheldWiredContractEditorViewProps> = (props) => {
    const { title, draft, canWrite, saving, renderNodeIcon, onPatch, onEditNode, onChangeRule, onSetGive } = props;
    const type = draft.contractType;
    const give = draft.definition.youGiveRule;
    const get = draft.definition.youGetRule;
    const locked = !canWrite || saving;

    return (
        <HandheldContractSheet saveDisabled={locked} title={title} uniqueKey="wired-contract" onClose={props.onClose} onSave={props.onSave}>
            <fieldset className="octane-handheld-staff-contract__editable" disabled={locked}>
                {type === WIRED_CONTRACT_PAYMENT && (
                    <>
                        <HandheldContractSection title={LocalizeText('wiredcontracts.payment_contract.mode')}>
                            {[WIRED_CONTRACT_MODE_DONATION, WIRED_CONTRACT_MODE_SPECIFIC].map((mode) => (
                                <HandheldContractChoice key={mode} label={LocalizeText(`wiredcontracts.payment_contract.mode.${mode}`)}>
                                    <Radio
                                        checked={draft.paymentMode === mode}
                                        name="wired-contract-payment-mode-phone"
                                        onCheckedChange={() => onPatch({ paymentMode: mode })}
                                    />
                                </HandheldContractChoice>
                            ))}
                        </HandheldContractSection>
                        <HandheldContractSection title={LocalizeText('wiredcontracts.payment_contract.receive_text')}>
                            <input
                                aria-label={LocalizeText('wiredcontracts.payment_contract.receive_text')}
                                className="octane-handheld-staff__input"
                                maxLength={WIRED_CONTRACT_RECEIVE_TEXT_MAX}
                                type="text"
                                value={draft.receiveText}
                                onChange={(event) => onPatch({ receiveText: event.target.value })}
                            />
                        </HandheldContractSection>
                    </>
                )}
                {type !== WIRED_CONTRACT_REWARD && give && (
                    <HandheldContractSection
                        disabled={type === WIRED_CONTRACT_PAYMENT && draft.paymentMode !== WIRED_CONTRACT_MODE_SPECIFIC}
                        title={LocalizeText('wiredcontracts.payment_requirements')}
                    >
                        {give.map((rule, index) => (
                            <HandheldContractRule
                                // biome-ignore lint/suspicious/noArrayIndexKey: a rule has no id; its position is the rule number in its title
                                key={index}
                                renderNodeIcon={renderNodeIcon}
                                rule={rule}
                                title={LocalizeText('wiredcontracts.payment_rule', ['i'], [String(index + 1)])}
                                onChange={(next) => onChangeRule('give', index, next)}
                                onEdit={(node) => onEditNode('give', index, node)}
                                onRemove={index > 0 ? () => onSetGive(give.filter((_unused, position) => position !== index)) : undefined}
                            />
                        ))}
                        <HandheldPageButton disabled={give.length >= WIRED_CONTRACT_MAX_RULES} onClick={() => onSetGive([...give, { nodes: [] }])}>
                            {LocalizeText('wiredcontracts.payment_add_more')}
                        </HandheldPageButton>
                    </HandheldContractSection>
                )}
                {type !== WIRED_CONTRACT_PAYMENT && get && (
                    <HandheldContractSection title={LocalizeText('wiredcontracts.reward_requirements')}>
                        <HandheldContractRule
                            renderNodeIcon={renderNodeIcon}
                            rule={get}
                            title={LocalizeText('wiredcontracts.reward_rule')}
                            onChange={(next) => onChangeRule('get', 0, next)}
                            onEdit={(node) => onEditNode('get', 0, node)}
                        />
                    </HandheldContractSection>
                )}
                {type === WIRED_CONTRACT_PAYMENT && (
                    <HandheldContractSection title={LocalizeText('wiredcontracts.payment_contract.layout_type')}>
                        <Select
                            aria-label={LocalizeText('wiredcontracts.payment_contract.layout_type')}
                            className="octane-handheld-staff__select"
                            disabled={locked}
                            value={WIRED_CONTRACT_LAYOUTS.includes(draft.layoutType) ? draft.layoutType : WIRED_CONTRACT_LAYOUTS[0]}
                            onChange={(event) => onPatch({ layoutType: event.target.value })}
                        >
                            {WIRED_CONTRACT_LAYOUTS.map((layout, index) => (
                                <option key={layout} value={layout}>
                                    {LocalizeText(`wiredcontracts.payment_contract.layout_type.${index}`)}
                                </option>
                            ))}
                        </Select>
                    </HandheldContractSection>
                )}
                {type === WIRED_CONTRACT_REWARD && (
                    <>
                        <HandheldContractSection title={LocalizeText('wiredcontracts.reward_contract.reward_popup')}>
                            <textarea
                                aria-label={LocalizeText('wiredcontracts.reward_contract.reward_popup.text')}
                                className="octane-handheld-staff__input is-area"
                                maxLength={WIRED_CONTRACT_REWARD_TEXT_MAX}
                                placeholder={LocalizeText('wiredcontracts.reward_contract.reward_popup.text.tooltip')}
                                value={draft.rewardText}
                                onChange={(event) => onPatch({ rewardText: event.target.value })}
                            />
                            <HandheldContractChoice label={LocalizeText('wiredcontracts.reward_contract.reward_popup.show_by_default')}>
                                <Checkbox checked={draft.showDialog} onCheckedChange={(nextChecked) => onPatch({ showDialog: nextChecked })} />
                            </HandheldContractChoice>
                        </HandheldContractSection>
                        <HandheldContractSection
                            disabled={!wiredContractHasCreditNode(get)}
                            title={LocalizeText('wiredcontracts.reward_contract.earnings_category')}
                        >
                            <Select
                                aria-label={LocalizeText('wiredcontracts.reward_contract.earnings_category')}
                                className="octane-handheld-staff__select"
                                disabled={locked || !wiredContractHasCreditNode(get)}
                                value={draft.rewardCategory}
                                onChange={(event) => onPatch({ rewardCategory: Number(event.target.value) })}
                            >
                                {WIRED_CONTRACT_EARNINGS.map((category) => (
                                    <option key={category} value={category}>
                                        {LocalizeText(`wiredfurni.params.earnings_category.${category}`)}
                                    </option>
                                ))}
                            </Select>
                        </HandheldContractSection>
                    </>
                )}
            </fieldset>
        </HandheldContractSheet>
    );
};
