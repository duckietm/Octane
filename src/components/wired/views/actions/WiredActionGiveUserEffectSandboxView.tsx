import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { clampSandboxEffectId, USER_EFFECT_SANDBOX_MAX } from '../../../../api/wired/WiredUserEffect';
import { Text } from '../../../../common';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredSourcesSelector } from '../WiredSourcesSelector';
import { WiredActionBaseView } from './WiredActionBaseView';

/**
 * Official wf_act_give_user_effect_sandbox (84, AIR GiveUserEffectSandbox): any effect id 0..int max, 0 removes the
 * WIRED effect. intParams `[effectId]`; the server refuses ids on its blocked list.
 */
export const WiredActionGiveUserEffectSandboxView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [effectId, setEffectId] = useState('0');
    const [userSource, setUserSource] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        setEffectId(String(clampSandboxEffectId(trigger.intData?.[0] ?? 0)));
        setUserSource(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams([clampSandboxEffectId(parseInt(effectId, 10))]);
        setStringParam('');
        setSourceTypes({ furni: [], users: [userSource] });
    };

    const title = localizeWithFallback('wiredfurni.params.give_effect.id', 'Effect ID:');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={<WiredSourcesSelector showUsers={true} userSource={userSource} onChangeUsers={setUserSource} />}
            >
                <Text small>
                    {localizeWithFallback(
                        'wiredfurni.params.user_effect.sandbox_usage_info',
                        'Some effects, such as swimming, take priority over the WIRED effect while they are active. Enter 0 to remove the active WIRED effect'
                    )}
                </Text>
                <div className="flex flex-col gap-1">
                    <Text bold>{title}</Text>
                    <NumberInput
                        aria-label={title}
                        className="form-control form-control-sm"
                        max={USER_EFFECT_SANDBOX_MAX}
                        min={0}
                        style={{ maxWidth: 130 }}
                        value={effectId}
                        onChange={(event) => setEffectId(event.target.value)}
                    />
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
