import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { Checkbox } from '../../../../common/Checkbox';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

export const WiredTriggerUserGetsHandItemView: FC = () => {
    const { trigger = null, setIntParams = null } = useWired('trigger', 'setIntParams');
    const [filterEnabled, setFilterEnabled] = useState(false);
    const [handItemId, setHandItemId] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        const id = (trigger.intData?.length ?? 0) > 0 ? trigger.intData[0] : 0;

        setFilterEnabled(id > 0);
        setHandItemId(id);
    }, [trigger]);

    const save = () => setIntParams([filterEnabled ? Math.max(0, handItemId) : 0]);

    return (
        <NativeTextTree>
            <WiredTriggerBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE} save={save}>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('octane.wired.hand_item_filter', 'Hand item filter')}</Text>
                    <Text small>
                        {localizeWithFallback(
                            'octane.wired.fires_when_a_user_receives_a',
                            'Fires when a user receives a hand item. Leave unchecked to match any hand item.'
                        )}
                    </Text>
                    <div className="flex items-center gap-1">
                        <Checkbox checked={filterEnabled} id="handItemFilterEnabled" onCheckedChange={(nextChecked) => setFilterEnabled(nextChecked)} />
                        <Text>{localizeWithFallback('octane.wired.only_a_specific_hand_item_id', 'Only a specific hand item id')}</Text>
                    </div>
                    {filterEnabled && (
                        <NumberInput
                            className="form-control form-control-sm"
                            min={0}
                            value={handItemId}
                            onChange={(event) => setHandItemId(parseInt(event.target.value, 10) || 0)}
                        />
                    )}
                </div>
            </WiredTriggerBaseView>
        </NativeTextTree>
    );
};
