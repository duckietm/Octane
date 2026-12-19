import { type FC, useEffect, useState } from 'react';
import { WiredFurniType } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { WiredUIOptionSection } from '../WiredUIOptionSection';
import { WiredUISourceRows } from '../WiredUISourceRows';
import { WiredConditionBaseView } from './WiredConditionBaseView';

/**
 * Official wf_cnd_ui_is_open (47) and wf_cnd_ui_not_open (50): whether the users have one of the picked windows open.
 * intParams[0] = 1 also counts a window of the same window group; the user quantifier is the base view's.
 */
export const WiredConditionUIIsOpenView: FC<{}> = () => {
    const { trigger = null, setIntParams = null } = useWired('trigger', 'setIntParams');
    const [matchGroup, setMatchGroup] = useState(false);

    useEffect(() => {
        setMatchGroup((trigger?.intData?.[0] ?? 0) === 1);
    }, [trigger]);

    const save = () => setIntParams([matchGroup ? 1 : 0]);

    return (
        <NativeTextTree>
            <WiredConditionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                footer={<WiredUISourceRows />}
            >
                <WiredUIOptionSection
                    checked={matchGroup}
                    labelFallback="Match windows in the same window group"
                    labelKey="wiredfurni.params.ui_is_open.option"
                    testId="wired-ui-match-group"
                    titleFallback="Window ID"
                    titleKey="wired.ui.window_id"
                    onChange={setMatchGroup}
                />
            </WiredConditionBaseView>
        </NativeTextTree>
    );
};
