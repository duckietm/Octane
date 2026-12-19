import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { readUserEffectSelection, USER_EFFECT_FROM_FX_FURNI, writeUserEffectSelection } from '../../../../api/wired/WiredUserEffect';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { WiredUserEffectSelect, WiredUserEffectSources } from '../WiredUserEffectFields';
import { WiredActionBaseView } from './WiredActionBaseView';

/**
 * Official wf_act_give_user_effect (83, AIR `?_-AA?`): gives the users a WIRED effect from the server's list (wired
 * context 13) or the effect of the picked FX furni. intParams `[effectId, fromFxFurni]`; the furni are picked only in FX mode.
 */
export const WiredActionGiveUserEffectView: FC<{}> = () => {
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
            <WiredActionBaseView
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
                <Text small>
                    {localizeWithFallback(
                        'wiredfurni.params.user_effect.usage_info',
                        'Some effects, such as swimming, take priority over the WIRED effect while they are active. Select "None" to remove the active effect'
                    )}
                </Text>
                <WiredUserEffectSelect effectIds={trigger?.userEffectIds} value={selected} onChange={setSelected} />
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
