import { FC, useEffect, useState } from 'react';
import { localizeWithFallback, WiredFurniType } from '../../../../api';
import { Text } from '../../../../common';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Select } from '../../../../common/Select';
import { useWired } from '../../../../hooks';
import { WiredActionBaseView } from './WiredActionBaseView';

export const WiredActionQuickBopperView: FC<{}> = (props) => {
    const { trigger = null, setIntParams = null } = useWired('trigger', 'setIntParams');
    const [playOrStop, setPlayOrStop] = useState<number>(1);
    const [trackIndex, setTrackIndex] = useState<number>(0);

    useEffect(() => {
        if (!trigger) return;

        setPlayOrStop((trigger.intData?.length ?? 0) > 0 ? trigger.intData[0] : 1);
        setTrackIndex((trigger.intData?.length ?? 0) > 1 ? trigger.intData[1] : 0);
    }, [trigger]);

    const save = () => setIntParams([playOrStop, trackIndex]);

    return (
        <NativeTextTree>
            <WiredActionBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE} save={save}>
                <div className="flex flex-col gap-1">
                    <Text bold>{localizeWithFallback('wiredfurni.params.bopper.action', 'Music action')}</Text>
                    <Select
                        className="form-select form-select-sm"
                        value={playOrStop}
                        onChange={(event) => setPlayOrStop(parseInt(event.target.value, 10) || 0)}
                    >
                        <option value={1}>{localizeWithFallback('wiredfurni.params.bopper.play', 'Play')}</option>
                        <option value={0}>{localizeWithFallback('wiredfurni.params.bopper.stop', 'Stop')}</option>
                    </Select>
                </div>
                {playOrStop === 1 && (
                    <div className="flex flex-col gap-1">
                        <Text bold>{localizeWithFallback('wiredfurni.params.bopper.track', 'Track number')}</Text>
                        <Text small>{localizeWithFallback('wiredfurni.params.bopper.track.info', 'Playlist position to start from (0 = first track)')}</Text>
                        <NumberInput
                            className="form-control form-control-sm"
                            min={0}
                            value={trackIndex}
                            onChange={(event) => setTrackIndex(Math.max(0, parseInt(event.target.value, 10) || 0))}
                        />
                    </div>
                )}
            </WiredActionBaseView>
        </NativeTextTree>
    );
};
