import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { CONTRACT_DIR_PAY, CONTRACT_DIR_RECEIVE, type ContractTermRow, emptyRow, parseContractRules, serializeContractRules } from './contractTermWire';
import { WiredContractRulesEditor } from './WiredContractRulesEditor';
import { WiredExtraBaseView } from './WiredExtraBaseView';

/** Trade: both halves matter, so this is the contract that opens the full negotiation window. */
export const WiredContractTradeView: FC = () => {
    const { trigger = null, setIntParams = null, setStringParam = null } = useWired('trigger', 'setIntParams', 'setStringParam');
    const [giveRules, setGiveRules] = useState<ContractTermRow[][]>([[emptyRow(CONTRACT_DIR_PAY)]]);
    const [getRule, setGetRule] = useState<ContractTermRow[]>([emptyRow(CONTRACT_DIR_RECEIVE)]);

    useEffect(() => {
        if (!trigger) return;

        const parsed = parseContractRules(trigger.intData ?? [], trigger.stringData ?? '');
        setGiveRules(parsed.giveRules.length ? parsed.giveRules : [[emptyRow(CONTRACT_DIR_PAY)]]);
        setGetRule(parsed.getRule.length ? parsed.getRule : [emptyRow(CONTRACT_DIR_RECEIVE)]);
    }, [trigger]);

    const save = () => {
        const payload = serializeContractRules({ giveRules, getRule });
        setIntParams(payload.intParams);
        setStringParam(payload.stringParam);
    };

    return (
        <NativeTextTree>
            <WiredExtraBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID} save={save} cardStyle={{ width: 420 }}>
                <div className="flex flex-col gap-2">
                    <Text bold>{localizeWithFallback('octane.wired.the_user_pays', 'The user PAYS:')}</Text>
                    <WiredContractRulesEditor direction={CONTRACT_DIR_PAY} rules={giveRules} onChange={setGiveRules} />
                    <div className="octane-wired__divider" />
                    <Text bold>{localizeWithFallback('octane.wired.the_user_receives', 'The user RECEIVES:')}</Text>
                    <WiredContractRulesEditor
                        allowAlternatives={false}
                        direction={CONTRACT_DIR_RECEIVE}
                        rules={[getRule]}
                        onChange={(rules) => setGetRule(rules[0] ?? [])}
                    />
                    <Text small>
                        {localizeWithFallback(
                            'octane.wired.pick_a_chest_above_payment_is',
                            'Pick a chest above: payment is deposited and the reward sourced from its pool.'
                        )}
                    </Text>
                </div>
            </WiredExtraBaseView>
        </NativeTextTree>
    );
};
