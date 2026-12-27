import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { useWiredDualPicks } from '../../../../hooks/wired/useWiredDualPicks';
import { useWiredReferenceHolder } from '../../../../hooks/wired/useWiredReferenceHolder';
import { WiredFurniSelectionSourceRow } from '../WiredFurniSelectionSourceRow';
import { FURNI_SOURCES, sortWiredSourceOptions, type WiredSourceOption } from '../WiredSourcesSelector';
import { WIRED_VALUE_TARGET_FURNI } from '../WiredValueOrVariableField';
import { WiredConditionBaseView } from './WiredConditionBaseView';
import {
    chestAmountParams,
    type IChestAmountState,
    isChestAmountValid,
    readChestAmountState,
    WiredConditionChestAmountSections
} from './WiredConditionChestHasItemsView';

const SOURCE_TRIGGER = 0;
const SOURCE_SELECTED = 100;
const SOURCE_SECONDARY_SELECTED = 101;

/** The chests take the second pick list (source 101), as AIR's dual furni picking does. */
const CHEST_SOURCES: WiredSourceOption[] = sortWiredSourceOptions(
    [
        { value: 0, label: 'wiredfurni.params.sources.furni.0' },
        { value: SOURCE_SECONDARY_SELECTED, label: 'wiredfurni.params.sources.furni.101' },
        { value: 200, label: 'wiredfurni.params.sources.furni.200' },
        { value: 201, label: 'wiredfurni.params.sources.furni.201' }
    ],
    'furni'
);

/**
 * Chest Has Item Types (46), AIR `class_4118` on ChestHasAmount: the same comparison and value-or-variable amount as
 * Chest Has Items, furni slot 0 the item types (first picks, `sources.furni.title.item_types`) and slot 1 the chests
 * (second picks, `sources.furni.title.chests`), furni slot 2 and user slot 0 the holder the amount's variable is read on.
 */
export const WiredConditionChestHasItemTypeView: FC = () => {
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
    const [state, setState] = useState<IChestAmountState>(() => readChestAmountState([], [], ''));
    const [literalValid, setLiteralValid] = useState(true);
    const [typeSource, setTypeSource] = useState(SOURCE_SELECTED);
    const [chestSource, setChestSource] = useState(SOURCE_SECONDARY_SELECTED);
    const reference = useWiredReferenceHolder(trigger, 2, 0, SOURCE_TRIGGER);
    const referencePicks = state.target === WIRED_VALUE_TARGET_FURNI ? reference.furniSource : -1;
    const picks = useWiredDualPicks(
        { trigger, furniIds, setFurniIds, setFurniIds2, setAllowsFurni },
        [typeSource, referencePicks].includes(SOURCE_SELECTED),
        [chestSource, referencePicks].includes(SOURCE_SECONDARY_SELECTED)
    );

    useEffect(() => {
        if (!trigger) return;

        const slots = trigger.furniSourceTypes ?? [];

        setState(readChestAmountState(trigger.intData ?? [], trigger.variableIds, trigger.stringData ?? ''));
        setTypeSource(slots.length >= 1 ? slots[0] : SOURCE_SELECTED);
        setChestSource(slots.length >= 2 ? (slots[1] === SOURCE_SELECTED ? SOURCE_SECONDARY_SELECTED : slots[1]) : SOURCE_SECONDARY_SELECTED);
    }, [trigger]);

    const save = () => {
        const { intParams, variableIds } = chestAmountParams(state);

        setIntParams(intParams);
        setStringParam('');
        setVariableIds(variableIds);
        setSourceTypes({ furni: [typeSource, chestSource, reference.furniSource], users: [reference.userSource] });
        picks.commit();
    };

    const selectionLimit = trigger?.maximumItemSelectionCount ?? 0;

    return (
        <NativeTextTree>
            <WiredConditionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                validate={() => isChestAmountValid(state, literalValid)}
                showSelection={false}
                footer={
                    <div className="flex flex-col gap-2">
                        <WiredFurniSelectionSourceRow
                            title="wiredfurni.params.sources.furni.title.item_types"
                            options={FURNI_SOURCES}
                            value={typeSource}
                            selectionKind="primary"
                            selectionActive={picks.active === 'primary'}
                            selectionCount={picks.primaryIds.length}
                            selectionLimit={selectionLimit}
                            selectionEnabledValues={[SOURCE_SELECTED]}
                            onChange={setTypeSource}
                            onSelectionActivate={() => picks.activate('primary')}
                        />
                        <WiredFurniSelectionSourceRow
                            title="wiredfurni.params.sources.furni.title.chests"
                            options={CHEST_SOURCES}
                            value={chestSource}
                            selectionKind="secondary"
                            selectionActive={picks.active === 'secondary'}
                            selectionCount={picks.secondaryIds.length}
                            selectionLimit={selectionLimit}
                            selectionEnabledValues={[SOURCE_SECONDARY_SELECTED]}
                            onChange={(value) => setChestSource(value === SOURCE_SELECTED ? SOURCE_SECONDARY_SELECTED : value)}
                            onSelectionActivate={() => picks.activate('secondary')}
                        />
                    </div>
                }
            >
                <WiredConditionChestAmountSections
                    holderSource={{ ...reference, picks }}
                    state={state}
                    onChange={setState}
                    onValidityChange={setLiteralValid}
                />
            </WiredConditionBaseView>
        </NativeTextTree>
    );
};
