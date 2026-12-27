import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { Checkbox } from '../../../../common/Checkbox';
import { CollapsibleSection } from '../../../../common/CollapsibleSection';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Radio } from '../../../../common/Radio';
import { Select } from '../../../../common/Select';
import { useWired } from '../../../../hooks';
import { useWiredDualPicks } from '../../../../hooks/wired/useWiredDualPicks';
import { useWiredReferenceHolder } from '../../../../hooks/wired/useWiredReferenceHolder';
import { WiredFurniSelectionSourceRow } from '../WiredFurniSelectionSourceRow';
import { FURNI_SOURCES, WiredSourcesSelector } from '../WiredSourcesSelector';
import { readWiredValueTarget, variableTokenFromId, WIRED_VALUE_TARGET_FURNI, WiredValueOrVariableField } from '../WiredValueOrVariableField';
import { toWiredVariableIdOnTarget } from '../WiredVariableIds';
import { getCustomVariableItemId } from '../WiredVariablePickerData';
import { WiredActionBaseView } from './WiredActionBaseView';

export const CHEST_REWARD_MODE_AMOUNT = 0;
export const CHEST_REWARD_MODE_EVERYTHING = 1;
export const CHEST_POPUP_MAX_LENGTH = 200;
export const CHEST_POPUP_MAX_LINES = 3;
const GLOBAL_TARGET = -10;
const SOURCE_SELECTED = 100;
const SOURCE_SECONDARY_SELECTED = 101;

export const normalizeChestPopup = (text: string) =>
    (text ?? '').replace(/\r/g, '').split('\n').slice(0, CHEST_POPUP_MAX_LINES).join('\n').slice(0, CHEST_POPUP_MAX_LENGTH);

interface ChestRewardExtra {
    /** The collapsed section's title key and fallback. */
    titleKey: string;
    title: string;
    /** The sixth int's choices: value, text key and fallback. */
    options: { value: number; key: string; label: string }[];
    defaultValue: number;
    /** A dropdown (earnings category) or radios (iteration order). */
    dropdown?: boolean;
    /** Official: the iteration order has nothing to choose when the box gives everything. */
    disabledWhenEverything?: boolean;
}

/**
 * The official chest reward editor (`?_-b1s?`) both chest boxes share: rewarding mode, the amount
 * (a value or a variable on a furni, user, room or context), the reward popup and a box-specific sixth setting.
 * Ints `[mode, amount, from a variable, target, show popup by default, extra]`, the popup text as the
 * string, the variable id as the definition's variable id; furni slot 0 the chests (first picks), user slot 0 the
 * rewarded users, furni slot 1 and user slot 1 the holder the amount's variable is read on.
 */
export const WiredActionChestRewardBaseView: FC<{ extra: ChestRewardExtra }> = ({ extra }) => {
    const {
        trigger = null,
        furniIds = [],
        setFurniIds,
        setFurniIds2,
        setAllowsFurni,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null,
        setVariableIds = null
    } = useWired('trigger', 'furniIds', 'setFurniIds', 'setFurniIds2', 'setAllowsFurni', 'setIntParams', 'setStringParam', 'setSourceTypes', 'setVariableIds');
    const [mode, setMode] = useState(CHEST_REWARD_MODE_AMOUNT);
    const [amount, setAmount] = useState('1');
    const [isVariable, setIsVariable] = useState(false);
    const [target, setTarget] = useState(GLOBAL_TARGET);
    const [token, setToken] = useState('');
    const [showByDefault, setShowByDefault] = useState(false);
    const [popupText, setPopupText] = useState('');
    const [extraValue, setExtraValue] = useState(extra.defaultValue);
    const [chestSource, setChestSource] = useState(SOURCE_SELECTED);
    const [userSource, setUserSource] = useState(0);
    const [amountValid, setAmountValid] = useState(true);
    const reference = useWiredReferenceHolder(trigger, 1, 1);
    const referencePicks = target === WIRED_VALUE_TARGET_FURNI ? reference.furniSource : -1;
    const picks = useWiredDualPicks(
        { trigger, furniIds, setFurniIds, setFurniIds2, setAllowsFurni },
        [chestSource, referencePicks].includes(SOURCE_SELECTED),
        referencePicks === SOURCE_SECONDARY_SELECTED
    );

    useEffect(() => {
        if (!trigger) return;

        const data = trigger.intData ?? [];

        setMode(data[0] === CHEST_REWARD_MODE_EVERYTHING ? CHEST_REWARD_MODE_EVERYTHING : CHEST_REWARD_MODE_AMOUNT);
        setAmount(String(Math.max(1, data[1] ?? 1)));
        setIsVariable(data[2] === 1);
        setTarget(readWiredValueTarget(data[3], GLOBAL_TARGET));
        setShowByDefault(data[4] === 1);
        setExtraValue(extra.options.some((option) => option.value === data[5]) ? data[5] : extra.defaultValue);
        setToken(variableTokenFromId(trigger.variableIds?.[0] ?? ''));
        setPopupText(normalizeChestPopup(trigger.stringData ?? ''));
        setChestSource(trigger.furniSourceTypes?.[0] ?? SOURCE_SELECTED);
        setUserSource(trigger.userSourceTypes?.[0] ?? 0);
    }, [trigger, extra]);

    const save = () => {
        const variableId = isVariable ? getCustomVariableItemId(token) : 0;

        setIntParams([mode, Math.max(1, parseInt(amount, 10) || 1), isVariable ? 1 : 0, target, showByDefault ? 1 : 0, extraValue]);
        setStringParam(normalizeChestPopup(popupText));
        setVariableIds(variableId > 0 ? [toWiredVariableIdOnTarget(target, token)] : []);
        setSourceTypes({ furni: [chestSource, reference.furniSource], users: [userSource, reference.userSource] });
        picks.commit();
    };

    const validate = () => mode === CHEST_REWARD_MODE_EVERYTHING || (amountValid && (!isVariable || getCustomVariableItemId(token) > 0));
    const extraDisabled = extra.disabledWhenEverything && mode === CHEST_REWARD_MODE_EVERYTHING;

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                validate={validate}
                footerCollapsible={false}
                selectionPreview={
                    <WiredFurniSelectionSourceRow
                        title="wiredfurni.params.sources.furni.title.chests"
                        options={FURNI_SOURCES}
                        value={chestSource}
                        selectionKind="primary"
                        selectionActive={picks.active === 'primary'}
                        selectionCount={picks.primaryIds.length}
                        selectionLimit={trigger?.maximumItemSelectionCount ?? 0}
                        selectionEnabledValues={[SOURCE_SELECTED]}
                        onChange={setChestSource}
                        onSelectionActivate={() => picks.activate('primary')}
                    />
                }
                footer={
                    <WiredSourcesSelector
                        showUsers={true}
                        userSource={userSource}
                        usersTitle="wiredfurni.params.sources.users.title.reward_user"
                        onChangeUsers={setUserSource}
                    />
                }
            >
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.rewarding_mode', 'Rewarding mode')}</Text>
                    {[CHEST_REWARD_MODE_AMOUNT, CHEST_REWARD_MODE_EVERYTHING].map((value) => (
                        <label key={value} className="flex items-center gap-1">
                            <Radio name="chestRewardMode" checked={mode === value} onCheckedChange={() => setMode(value)} />
                            <Text>
                                {localizeWithFallback(
                                    `wiredfurni.params.rewarding_mode.${value}`,
                                    value === 0
                                        ? localizeWithFallback('octane.wired.give_a_specific_amount', 'Give a specific amount')
                                        : localizeWithFallback('octane.wired.give_everything', 'Give everything')
                                )}
                            </Text>
                        </label>
                    ))}
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.amount_to_give', 'Amount to give:')}</Text>
                    {/* AIR ?_-b1s?: createValueOrVariableSection(0, mergedSourceOptions(0), amount_to_give, 1, int max), disabled
                        when the box gives everything (onModeChange); its holder is the merged "Variable reference" slot. */}
                    <WiredValueOrVariableField
                        disabled={mode === CHEST_REWARD_MODE_EVERYTHING}
                        holderSource={{ ...reference, picks }}
                        holderTitle="wiredfurni.params.sources.merged.title.variables_reference"
                        isVariable={isVariable}
                        label={localizeWithFallback('wiredfurni.params.amount_to_give', 'Amount to give:')}
                        literal={amount}
                        min={1}
                        target={target}
                        token={token}
                        onIsVariableChange={setIsVariable}
                        onLiteralChange={setAmount}
                        onTargetChange={setTarget}
                        onTokenChange={setToken}
                        onValidityChange={setAmountValid}
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.reward_contract.reward_popup', 'Reward popup')}</Text>
                    <textarea
                        aria-label={localizeWithFallback('octane.wired.reward_popup', 'reward popup')}
                        className="form-control form-control-sm"
                        maxLength={CHEST_POPUP_MAX_LENGTH}
                        rows={CHEST_POPUP_MAX_LINES}
                        title={localizeWithFallback('wiredfurni.reward_contract.reward_popup.text.tooltip', 'The text shown to the rewarded user')}
                        value={popupText}
                        onChange={(event) => setPopupText(normalizeChestPopup(event.target.value))}
                    />
                    <label className="flex items-center gap-1">
                        <Checkbox checked={showByDefault} onCheckedChange={(nextChecked) => setShowByDefault(nextChecked)} />
                        <Text>{localizeWithFallback('wiredfurni.reward_contract.reward_popup.show_by_default', 'Show the popup by default')}</Text>
                    </label>
                </div>
                <CollapsibleSection title={<Text bold>{localizeWithFallback(extra.titleKey, extra.title)}</Text>}>
                    <fieldset className="flex flex-col gap-1 pt-1" disabled={extraDisabled}>
                        {extra.dropdown ? (
                            <Select
                                aria-label={localizeWithFallback('octane.wired.chest_extra', 'chest extra')}
                                className="form-select form-select-sm"
                                value={extraValue}
                                onChange={(event) => setExtraValue(Number(event.target.value))}
                            >
                                {extra.options.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {localizeWithFallback(option.key, option.label)}
                                    </option>
                                ))}
                            </Select>
                        ) : (
                            extra.options.map((option) => (
                                <label key={option.value} className="flex items-center gap-1">
                                    <Radio name="chestRewardExtra" checked={extraValue === option.value} onCheckedChange={() => setExtraValue(option.value)} />
                                    <Text>{localizeWithFallback(option.key, option.label)}</Text>
                                </label>
                            ))
                        )}
                    </fieldset>
                </CollapsibleSection>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
