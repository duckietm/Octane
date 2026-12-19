import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { readUserEffectSelection, USER_EFFECT_FROM_FX_FURNI, writeUserEffectSelection } from '../../../../api/wired/WiredUserEffect';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { WiredUserEffectSelect, WiredUserEffectSources } from '../WiredUserEffectFields';
import { WiredConditionBaseView } from './WiredConditionBaseView';

/**
 * Official wf_cnd_user_has_effect (49) and wf_cnd_not_user_has_effect (52), AIR `?_-3A?`: the give user effect editor
 * without its usage info. intParams `[effectId, fromFxFurni]`; the quantifier is the base view's.
 */
export const WiredConditionUserHasEffectView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [selected, setSelected] = useState(0);
    const [furniSource, setFurniSource] = useState(100);
    const [userSource, setUserSource] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        setSelected(readUserEffectSelection(trigger.intData));
        setFurniSource(slotFurniSource(trigger));
        setUserSource(slotUserSource(trigger));
    }, [trigger]);

    const fromFxFurni = selected === USER_EFFECT_FROM_FX_FURNI;

    const save = () => {
        setIntParams(writeUserEffectSelection(selected));
        setStringParam('');
        setSourceTypes({ furni: [furniSource], users: [userSource] });
    };

    return (
        <NativeTextTree>
            <WiredConditionBaseView
                hasSpecialInput={true}
                requiresFurni={fromFxFurni ? WiredFurniType.STUFF_SELECTION_OPTION_BY_ID : WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={
                    <WiredUserEffectSources
                        fromFxFurni={fromFxFurni}
                        furniSource={furniSource}
                        userSource={userSource}
                        onFurniSourceChange={setFurniSource}
                        onUserSourceChange={setUserSource}
                    />
                }
            >
                <WiredUserEffectSelect effectIds={trigger?.userEffectIds} value={selected} onChange={setSelected} />
            </WiredConditionBaseView>
        </NativeTextTree>
    );
};
