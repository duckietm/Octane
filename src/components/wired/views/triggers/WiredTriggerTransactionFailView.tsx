import type { FC } from 'react';
import { CreateLinkEvent, LocalizeText, localizeWithFallback, WiredFurniType } from '../../../../api';
import { Button, Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { hasWiredAdvancedSources, WiredAdvancedSourceRows } from '../WiredAdvancedSourceRows';
import { WiredTriggerBaseView } from './WiredTriggerBaseView';

const SOURCE_SELECTED = 100;
const CONTRACT_TITLES = { 0: 'wiredfurni.params.sources.furni.title.contracts' };

/**
 * Official: no params, the usage info and a "view in menu" button to the variable overview, where
 * the failure reason (@event.transaction_failed.reason) is listed. The picks are the contracts (or the transaction box of a
 * transaction without one) it listens to; without picks every failed transaction fires it.
 */
export const WiredTriggerTransactionFailView: FC = () => {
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
                <div className="flex flex-col gap-2">
                    <Text small>{localizeWithFallback('wiredfurni.params.transaction_failed.usage_info', 'Fires when a transaction of this room fails.')}</Text>
                    <div className="flex justify-center">
                        <Button variant="secondary" onClick={() => CreateLinkEvent('wiredmenu/open/variable_overview/@event.transaction_failed.reason')}>
                            {LocalizeText('wiredfurni.view_in_menu')}
                        </Button>
                    </div>
                </div>
            </WiredTriggerBaseView>
        </NativeTextTree>
    );
};
