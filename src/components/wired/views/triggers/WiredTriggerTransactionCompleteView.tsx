import type { FC } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { hasWiredAdvancedSources, WiredAdvancedSourceRows } from '../WiredAdvancedSourceRows';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

const SOURCE_SELECTED = 100;
const CONTRACT_TITLES = { 0: 'wiredfurni.params.sources.furni.title.contracts' };

/**
 * Official: no params, the usage info and the picked contracts (or the transaction box of a transaction without one). Without
 * picks every transaction of the room fires it.
 */
export const WiredTriggerTransactionCompleteView: FC = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');

    const save = () => {
        setIntParams([]);
        setStringParam('');
        setSourceTypes({ furni: [SOURCE_SELECTED], users: [] });
    };

    return (
        <NativeTextTree>
            <WiredTriggerBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                footer={hasWiredAdvancedSources(trigger) ? <WiredAdvancedSourceRows furniTitles={CONTRACT_TITLES} /> : null}
            >
                <Text small>
                    {localizeWithFallback('wiredfurni.params.transaction_complete.usage_info', 'Fires when a transaction of this room completes.')}
                </Text>
            </WiredTriggerBaseView>
        </NativeTextTree>
    );
};
