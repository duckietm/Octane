import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { slotUserSource } from '../WiredSourceSlots';
import { WiredSourcesSelector } from '../WiredSourcesSelector';
import { WiredConditionBaseView } from './WiredConditionBaseView';

/**
 * Official wf_cnd_cine_camera_controlled (48) and its negative wf_cnd_cine_no_camera_control (51), AIR `?_-Oo?`: the
 * selected users' camera is (not) controlled by WIRED. No params; user slot 0 with the default title.
 */
export const WiredConditionCinematicCameraControlledView: FC<{}> = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [userSource, setUserSource] = useState(0);

    useEffect(() => {
        if (!trigger) return;

        setUserSource(slotUserSource(trigger));
    }, [trigger]);

    const save = () => {
        setIntParams([]);
        setStringParam('');
        setSourceTypes({ furni: [], users: [userSource] });
    };

    return (
        <NativeTextTree>
            <WiredConditionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE}
                save={save}
                footer={<WiredSourcesSelector showUsers={true} userSource={userSource} onChangeUsers={setUserSource} />}
            />
        </NativeTextTree>
    );
};
