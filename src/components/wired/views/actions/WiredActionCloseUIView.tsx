import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { WiredUIOptionSection } from '../WiredUIOptionSection';
import { WiredUISourceRows } from '../WiredUISourceRows';
import { WiredActionBaseView } from './WiredActionBaseView';

/** Official wf_act_close_ui (68): closes the picked windows; intParams[0] = 1 also closes a window of the same window group. */
export const WiredActionCloseUIView: FC<{}> = () => {
    const { trigger = null, setIntParams = null } = useWired('trigger', 'setIntParams');
    const [closeGroup, setCloseGroup] = useState(false);

    useEffect(() => {
        setCloseGroup((trigger?.intData?.[0] ?? 0) === 1);
    }, [trigger]);

    const save = () => setIntParams([closeGroup ? 1 : 0]);

    return (
        <NativeTextTree>
            <WiredActionBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID} save={save} footer={<WiredUISourceRows />}>
                <WiredUIOptionSection
                    checked={closeGroup}
                    labelFallback="Close window from the same window group"
                    labelKey="wiredfurni.params.close_ui.option"
                    testId="wired-ui-close-group"
                    titleFallback="Window ID"
                    titleKey="wired.ui.window_id"
                    onChange={setCloseGroup}
                />
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
