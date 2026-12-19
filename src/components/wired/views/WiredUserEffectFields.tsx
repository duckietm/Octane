import type { FC } from 'react';
import { localizeWithFallback } from '../../../api';
import { buildUserEffectOptions, USER_EFFECT_FROM_FX_FURNI, USER_EFFECT_NONE } from '../../../api/wired/WiredUserEffect';
import { Text } from '../../../common';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Select } from '../../../common/Select';
import { WiredSourcesSelector } from './WiredSourcesSelector';

/** AIR furniSelectionTitle of the user effect boxes: the FX furni the effect is read from. */
export const USER_EFFECT_FX_FURNI_TITLE = 'wiredfurni.params.user_effect.fx_furniture';

const effectLabel = (id: number): string => {
    if (id === USER_EFFECT_NONE) return localizeWithFallback('wiredfurni.params.user_effect.none', 'None');
    if (id === USER_EFFECT_FROM_FX_FURNI) return localizeWithFallback('wiredfurni.params.user_effect.from_fx_furniture', 'Use the selected effect furni');

    return localizeWithFallback(`fx_${id}`, `Effect ${id}`);
};

interface WiredUserEffectSelectProps {
    /** Wired context 13, in the server's order. */
    effectIds: readonly number[] | null | undefined;
    value: number;
    onChange: (value: number) => void;
}

/** AIR's "Select an effect:" section: the server's effects, "None" and the FX furni pseudo-option after it. */
export const WiredUserEffectSelect: FC<WiredUserEffectSelectProps> = ({ effectIds, value, onChange }) => {
    const options = buildUserEffectOptions(effectIds, value);
    const title = localizeWithFallback('wiredfurni.params.user_effect.selection', 'Select an effect:');

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-1">
                <Text bold>{title}</Text>
                <Select
                    aria-label={title}
                    className="form-select form-select-sm"
                    data-testid="wired-user-effect"
                    value={value}
                    onChange={(event) => onChange(parseInt(event.target.value, 10))}
                >
                    {options.map((id) => (
                        <option key={id} value={id}>
                            {effectLabel(id)}
                        </option>
                    ))}
                </Select>
            </div>
        </NativeTextTree>
    );
};

interface WiredUserEffectSourcesProps {
    fromFxFurni: boolean;
    furniSource: number;
    userSource: number;
    onFurniSourceChange: (value: number) => void;
    onUserSourceChange: (value: number) => void;
}

/** The FX furni source (only usable in "from FX furni" mode, AIR isInputSourceDisabled) and the users to affect. */
export const WiredUserEffectSources: FC<WiredUserEffectSourcesProps> = (props) => {
    const { fromFxFurni, furniSource, userSource, onFurniSourceChange, onUserSourceChange } = props;

    return (
        <NativeTextTree>
            <div className="flex flex-col gap-2">
                <fieldset className={`m-0 border-0 p-0 ${fromFxFurni ? '' : 'opacity-50'}`} data-testid="wired-user-effect-fx-source" disabled={!fromFxFurni}>
                    <WiredSourcesSelector
                        furniSource={furniSource}
                        furniTitle={USER_EFFECT_FX_FURNI_TITLE}
                        showFurni={true}
                        onChangeFurni={onFurniSourceChange}
                    />
                </fieldset>
                <hr className="m-0 bg-dark" />
                <WiredSourcesSelector showUsers={true} userSource={userSource} onChangeUsers={onUserSourceChange} />
            </div>
        </NativeTextTree>
    );
};
