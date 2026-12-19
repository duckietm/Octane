import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { WiredUIOptionSection } from '../WiredUIOptionSection';
import { WiredUISourceRows } from '../WiredUISourceRows';
import { WiredActionBaseView } from './WiredActionBaseView';

/** Official wf_act_open_ui (67): opens the picked windows for the users; intParams[0] = 1 closes a window already open first. */
export const WiredActionOpenUIView: FC<{}> = () => {
    const { trigger = null, setIntParams = null } = useWired('trigger', 'setIntParams');
    const [closeExisting, setCloseExisting] = useState(false);

    useEffect(() => {
        setCloseExisting((trigger?.intData?.[0] ?? 0) === 1);
    }, [trigger]);

    const save = () => setIntParams([closeExisting ? 1 : 0]);

    return (
        <NativeTextTree>
            <WiredActionBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID} save={save} footer={<WiredUISourceRows />}>
                <WiredUIOptionSection
                    checked={closeExisting}
                    defaultOpen={true}
                    labelFallback="Close existing window"
                    labelKey="wiredfurni.params.open_ui.option"
                    testId="wired-ui-close-existing"
                    titleFallback="Existing window"
                    titleKey="wired.ui.replacement"
                    onChange={setCloseExisting}
                />
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
