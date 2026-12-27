import { type FC, useEffect, useState } from 'react';
import { LocalizeText, localizeWithFallback, WiredFurniType } from '../../../../api';
import {
    CUSTOM_CONTRACT_COINS,
    CUSTOM_CONTRACT_FURNI,
    CUSTOM_CONTRACT_MAX_AMOUNT,
    CUSTOM_CONTRACT_MIN_AMOUNT,
    type CustomContractElement,
    emptyCustomContractElement,
    readCustomContractElement,
    writeCustomContractElement
} from '../../../../api/wired/WiredCustomContract';
import { Text } from '../../../../common';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { useWired } from '../../../../hooks';
import { useWiredDualPicks } from '../../../../hooks/wired/useWiredDualPicks';
import { useWiredReferenceHolder } from '../../../../hooks/wired/useWiredReferenceHolder';
import { WiredFurniSelectionSourceRow } from '../WiredFurniSelectionSourceRow';
import { FURNI_SOURCES, sortWiredSourceOptions, type WiredSourceOption } from '../WiredSourcesSelector';
import { type IWiredValueHolderSource, variableTokenFromId, WIRED_VALUE_TARGET_FURNI, WiredValueOrVariableField } from '../WiredValueOrVariableField';
import { toWiredVariableIdOnTarget, wiredVariableIdList } from '../WiredVariableIds';
import { getCustomVariableItemId } from '../WiredVariablePickerData';
import { WiredExtraBaseView } from './WiredExtraBaseView';

const SOURCE_SELECTED = 100;
const SOURCE_SECONDARY_SELECTED = 101;
const ELEMENT_TYPES = [CUSTOM_CONTRACT_COINS, CUSTOM_CONTRACT_FURNI];
const ELEMENT_TYPE_LABELS = ['Coins', 'Furni'];

/** The reward furni take the second pick list (source 101), as AIR's dual furni picking does. */
const REWARD_SOURCES: WiredSourceOption[] = sortWiredSourceOptions(
    [
        { value: 0, label: 'wiredfurni.params.sources.furni.0' },
        { value: SOURCE_SECONDARY_SELECTED, label: 'wiredfurni.params.sources.furni.101' },
        { value: 200, label: 'wiredfurni.params.sources.furni.200' },
        { value: 201, label: 'wiredfurni.params.sources.furni.201' }
    ],
    'furni'
);

type Half = 'payment' | 'reward';

interface ElementSectionProps {
    half: Half;
    element: CustomContractElement;
    /** The merged source the amount's variable is read on. */
    holderSource: IWiredValueHolderSource;
    onChange: (element: CustomContractElement) => void;
    onValidityChange: (valid: boolean) => void;
}

/** AIR: a collapsed section with the enable checkbox revealing the element type and the value-or-variable amount. */
const ElementSection: FC<ElementSectionProps> = ({ half, element, holderSource, onChange, onValidityChange }) => {
    const title = LocalizeText(`wiredfurni.params.custom_contract.${half}`);
    const enableLabel = LocalizeText(`wiredfurni.params.custom_contract.enable_${half}`);
    const amountLabel = localizeWithFallback('wiredfurni.params.custom_contract.amount_selection', 'Select amount:');

    return (
        <NativeTextTree>
            <details>
                <summary>
                    <Text bold>{title}</Text>
                </summary>
                <div className="flex flex-col gap-1 pt-1">
                    <label className="flex items-center gap-1">
                        <Checkbox
                            aria-label={enableLabel}
                            checked={element.enabled}
                            onCheckedChange={(nextChecked) => onChange({ ...element, enabled: nextChecked })}
                        />
                        <Text>{enableLabel}</Text>
                    </label>
                    <fieldset className="flex flex-col gap-1 ps-3" disabled={!element.enabled}>
                        <Text bold>{localizeWithFallback('wiredfurni.params.custom_contract.element_type_selection', 'Element type:')}</Text>
                        <div className="flex items-center gap-3">
                            {ELEMENT_TYPES.map((type) => (
                                <label key={type} className="flex items-center gap-1">
                                    <Radio
                                        name={`customContract-${half}-type`}
                                        checked={element.type === type}
                                        onCheckedChange={() => onChange({ ...element, type })}
                                    />
                                    <Text>
                                        {localizeWithFallback(`wiredfurni.params.custom_contract.element_type_selection.${type}`, ELEMENT_TYPE_LABELS[type])}
                                    </Text>
                                </label>
                            ))}
                        </div>
                        <Text bold>{amountLabel}</Text>
                        <WiredValueOrVariableField
                            disabled={!element.enabled}
                            holderSource={holderSource}
                            holderTitle={`wiredfurni.params.sources.merged.title.variables_reference_${half}`}
                            isVariable={element.fromVariable}
                            label={`${title}: ${amountLabel}`}
                            literal={element.literal}
                            max={CUSTOM_CONTRACT_MAX_AMOUNT}
                            min={CUSTOM_CONTRACT_MIN_AMOUNT}
                            target={element.target}
                            token={element.token}
                            onIsVariableChange={(fromVariable) => onChange({ ...element, fromVariable })}
                            onLiteralChange={(literal) => onChange({ ...element, literal })}
                            onTargetChange={(target) => onChange({ ...element, target })}
                            onTokenChange={(token) => onChange({ ...element, token })}
                            onValidityChange={onValidityChange}
                        />
                    </fieldset>
                </div>
            </details>
        </NativeTextTree>
    );
};

/**
 * The official Custom Contract (addon 20, AIR `chests/class_4234`): the usage warning, then a payment and a reward
 * section, each switched on by its checkbox and holding the element type (coins or furni) and the amount (1..100000,
 * a value or a variable). Ints `[payment on, type, from a variable, amount, target, reward on, type,
 * from a variable, amount, target]`, variable ids `[payment, reward]`; furni slot 0 the payment furni (first picks),
 * slot 1 the reward furni (second picks), each usable only while its element is on and furni; furni slots 2 and 3 with
 * user slots 0 and 1 the holders the payment and reward variables are read on.
 */
export const WiredCustomContractOfficialView: FC = () => {
    const {
        trigger = null,
        furniIds = [],
        setFurniIds,
        setFurniIds2,
        setIntParams,
        setStringParam,
        setVariableIds,
        setSourceTypes,
        setAllowsFurni
    } = useWired('trigger', 'furniIds', 'setFurniIds', 'setFurniIds2', 'setIntParams', 'setStringParam', 'setVariableIds', 'setSourceTypes', 'setAllowsFurni');
    const [payment, setPayment] = useState<CustomContractElement>(emptyCustomContractElement);
    const [reward, setReward] = useState<CustomContractElement>(emptyCustomContractElement);
    const [paymentValid, setPaymentValid] = useState(true);
    const [rewardValid, setRewardValid] = useState(true);
    const [paymentSource, setPaymentSource] = useState(SOURCE_SELECTED);
    const [rewardSource, setRewardSource] = useState(SOURCE_SECONDARY_SELECTED);
    const paymentReference = useWiredReferenceHolder(trigger, 2, 0);
    const rewardReference = useWiredReferenceHolder(trigger, 3, 1);

    const paymentPicksFurni = payment.enabled && payment.type === CUSTOM_CONTRACT_FURNI;
    const rewardPicksFurni = reward.enabled && reward.type === CUSTOM_CONTRACT_FURNI;
    const readsPicks = (source: number) =>
        (payment.enabled && payment.target === WIRED_VALUE_TARGET_FURNI && paymentReference.furniSource === source) ||
        (reward.enabled && reward.target === WIRED_VALUE_TARGET_FURNI && rewardReference.furniSource === source);
    const picks = useWiredDualPicks(
        { trigger, furniIds, setFurniIds, setFurniIds2, setAllowsFurni },
        (paymentSource === SOURCE_SELECTED && paymentPicksFurni) || readsPicks(SOURCE_SELECTED),
        (rewardSource === SOURCE_SECONDARY_SELECTED && rewardPicksFurni) || readsPicks(SOURCE_SECONDARY_SELECTED)
    );

    useEffect(() => {
        if (!trigger) return;

        const data = trigger.intData ?? [];
        const slots = trigger.furniSourceTypes ?? [];

        setPayment(readCustomContractElement(data, 0, variableTokenFromId(trigger.variableIds?.[0] ?? '')));
        setReward(readCustomContractElement(data, 5, variableTokenFromId(trigger.variableIds?.[1] ?? '')));
        setPaymentSource(slots.length >= 1 ? slots[0] : SOURCE_SELECTED);
        setRewardSource(slots.length >= 2 ? (slots[1] === SOURCE_SELECTED ? SOURCE_SECONDARY_SELECTED : slots[1]) : SOURCE_SECONDARY_SELECTED);
    }, [trigger]);

    const save = () => {
        const paymentVariable = payment.enabled && payment.fromVariable ? getCustomVariableItemId(payment.token) : 0;
        const rewardVariable = reward.enabled && reward.fromVariable ? getCustomVariableItemId(reward.token) : 0;

        setIntParams([...writeCustomContractElement(payment, paymentVariable), ...writeCustomContractElement(reward, rewardVariable)]);
        setStringParam('');
        setVariableIds(
            wiredVariableIdList(
                paymentVariable > 0 ? toWiredVariableIdOnTarget(payment.target, payment.token) : '',
                rewardVariable > 0 ? toWiredVariableIdOnTarget(reward.target, reward.token) : ''
            )
        );
        setSourceTypes({
            furni: [paymentSource, rewardSource, paymentReference.furniSource, rewardReference.furniSource],
            users: [paymentReference.userSource, rewardReference.userSource]
        });
        picks.commit(rewardSource === SOURCE_SECONDARY_SELECTED || readsPicks(SOURCE_SECONDARY_SELECTED));
    };

    const elementValid = (element: CustomContractElement, valid: boolean) =>
        !element.enabled || (valid && (!element.fromVariable || getCustomVariableItemId(element.token) > 0));
    const validate = () => elementValid(payment, paymentValid) && elementValid(reward, rewardValid);
    const selectionLimit = trigger?.maximumItemSelectionCount ?? 0;

    // AIR forceHidePickFurniInstructions, widthModifier 1.2: the two source rows are the whole selection.
    return (
        <NativeTextTree>
            <WiredExtraBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                validate={validate}
                widthModifier={1.2}
                allowScrolling
                showSelection={false}
                footerCollapsible={false}
                footer={
                    <div className="flex flex-col gap-2">
                        <fieldset disabled={!paymentPicksFurni} className={paymentPicksFurni ? undefined : 'opacity-50'}>
                            <WiredFurniSelectionSourceRow
                                title="wiredfurni.params.sources.furni.title.payment"
                                options={FURNI_SOURCES}
                                value={paymentSource}
                                selectionKind="primary"
                                selectionActive={picks.active === 'primary'}
                                selectionCount={picks.primaryIds.length}
                                selectionLimit={selectionLimit}
                                selectionEnabledValues={[SOURCE_SELECTED]}
                                onChange={setPaymentSource}
                                onSelectionActivate={() => picks.activate('primary')}
                            />
                        </fieldset>
                        <fieldset disabled={!rewardPicksFurni} className={rewardPicksFurni ? undefined : 'opacity-50'}>
                            <WiredFurniSelectionSourceRow
                                title="wiredfurni.params.sources.furni.title.reward"
                                options={REWARD_SOURCES}
                                value={rewardSource}
                                selectionKind="secondary"
                                selectionActive={picks.active === 'secondary'}
                                selectionCount={picks.secondaryIds.length}
                                selectionLimit={selectionLimit}
                                selectionEnabledValues={[SOURCE_SECONDARY_SELECTED]}
                                onChange={(value) => setRewardSource(value === SOURCE_SELECTED ? SOURCE_SECONDARY_SELECTED : value)}
                                onSelectionActivate={() => picks.activate('secondary')}
                            />
                        </fieldset>
                    </div>
                }
            >
                <div className="flex flex-col gap-2">
                    <Text small className="whitespace-pre-line">
                        {LocalizeText('wiredfurni.params.custom_contract.usage_warning').replace(/\\n/g, '\n')}
                    </Text>
                    <ElementSection
                        half="payment"
                        element={payment}
                        holderSource={{ ...paymentReference, picks }}
                        onChange={setPayment}
                        onValidityChange={setPaymentValid}
                    />
                    <ElementSection
                        half="reward"
                        element={reward}
                        holderSource={{ ...rewardReference, picks }}
                        onChange={setReward}
                        onValidityChange={setRewardValid}
                    />
                </div>
            </WiredExtraBaseView>
        </NativeTextTree>
    );
};
