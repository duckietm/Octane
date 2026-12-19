import type { FC } from 'react';
import { WiredFurniType } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { hasWiredAdvancedSources, WiredUISourceRows } from '../WiredUISourceRows';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

/** Official wf_trg_ui_closed (32): fires when a player ends one of the picked windows; only the window furni are picked. */
export const WiredTriggerUIClosedView: FC<{}> = () => {
    const { trigger = null, setIntParams = null, setStringParam = null } = useWired('trigger', 'setIntParams', 'setStringParam');

    const save = () => {
        setIntParams([]);
        setStringParam('');
    };

    return (
        <NativeTextTree>
            <WiredTriggerBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                footer={hasWiredAdvancedSources(trigger) ? <WiredUISourceRows /> : null}
            />
        </NativeTextTree>
    );
};
