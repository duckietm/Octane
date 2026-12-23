import { type FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { useWired } from '../../../../hooks';
import { slotFurniSource, slotUserSource } from '../WiredSourceSlots';
import { WiredSourcesSelector } from '../WiredSourcesSelector';
import { WiredActionBaseView } from './WiredActionBaseView';

/** AIR `?_-Y2z?`: the pet name is a text input of up to 32 characters. */
export const PET_MOVE_NAME_MAX_LENGTH = 32;

/** The user source "the pet specified by name"; a new box starts on it. */
export const NAMED_PET_SOURCE = 102;

/**
 * Official wf_act_pet_move (77, AIR `?_-Y2z?`): the pet called by name, or the pets of another source, walk to the picked
 * furni. stringParam the pet name, no int params; furni slot 0 is the target, user slot 0 the pets.
 */
export const WiredActionPetMoveView: FC = () => {
    const {
        trigger = null,
        setIntParams = null,
        setStringParam = null,
        setSourceTypes = null
    } = useWired('trigger', 'setIntParams', 'setStringParam', 'setSourceTypes');
    const [petName, setPetName] = useState('');
    const [furniSource, setFurniSource] = useState(100);
    const [userSource, setUserSource] = useState(NAMED_PET_SOURCE);

    useEffect(() => {
        if (!trigger) return;

        setPetName((trigger.stringData ?? '').slice(0, PET_MOVE_NAME_MAX_LENGTH));
        setFurniSource(slotFurniSource(trigger));
        setUserSource(slotUserSource(trigger, 0, NAMED_PET_SOURCE));
    }, [trigger]);

    const save = () => {
        setIntParams([]);
        setStringParam(petName.slice(0, PET_MOVE_NAME_MAX_LENGTH));
        setSourceTypes({ furni: [furniSource], users: [userSource] });
    };

    const title = localizeWithFallback('wiredfurni.params.pet.name', 'Pet name:');

    return (
        <NativeTextTree>
            <WiredActionBaseView
                hasSpecialInput={true}
                requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_BY_ID}
                save={save}
                footer={
                    <div className="flex flex-col gap-2">
                        <WiredSourcesSelector furniSource={furniSource} showFurni={true} onChangeFurni={setFurniSource} />
                        <hr className="m-0 bg-dark" />
                        <WiredSourcesSelector
                            showUsers={true}
                            userSource={userSource}
                            usersTitle="wiredfurni.params.sources.users.title.pets"
                            onChangeUsers={setUserSource}
                        />
                    </div>
                }
            >
                <div className="flex flex-col gap-1">
                    <Text bold>{title}</Text>
                    <Hint content={localizeWithFallback('wiredfurni.tooltip.pet.name', 'Enter the name of the pet that should walk to the furni.')}>
                        <input
                            aria-label={title}
                            className="form-control form-control-sm"
                            maxLength={PET_MOVE_NAME_MAX_LENGTH}
                            type="text"
                            value={petName}
                            onChange={(event) => setPetName(event.target.value.slice(0, PET_MOVE_NAME_MAX_LENGTH))}
                        />
                    </Hint>
                </div>
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
