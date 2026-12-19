import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { WiredSourcesSelector } from '../WiredSourcesSelector';
import { WiredActionBaseView } from './WiredActionBaseView';

/**
 * Official wf_act_user_walk_to_furni (78, AIR UserWalkToFurni): the users walk to the target furni, only while WIRED
 * controls their camera. No int or string params; furni slot 0 is the target, user slot 0 the walking users.
 */
export const WiredActionUserWalkToFurniView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [furniSource, setFurniSource] = useState(100);
    const [userSource, setUserSource] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        setFurniSource(slotFurniSource(trigger));
        setUserSource(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams([]);
        setStringParam('');
        setSourceTypes({ furni: [furniSource], users: [userSource] });
    };

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                footer={
                    <WiredSourcesSelector
                        furniSource={furniSource}
                        furniTitle="wiredfurni.params.sources.furni.title.mv.1"
                        showFurni={true}
                        showUsers={true}
                        userSource={userSource}
                        usersTitle="wiredfurni.params.sources.furni.title.mv_user2"
                        onChangeFurni={setFurniSource}
                        onChangeUsers={setUserSource}
                    />
                }
            >
                <Text small>
                    {localizeWithFallback(
                        'wiredfurni.params.user_walk_to_furni.usage_info',
                        "This WIRED effect only works while WIRED controls the user's camera"
                    )}
                </Text>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
