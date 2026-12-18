import { FC, ReactNode, useMemo } from 'react';
import { LocalizeText, localizeWithFallback } from '../../../../api';
import sourceFurniIcon from '../../../../assets/images/wired/source_furni.png';
import sourceUserIcon from '../../../../assets/images/wired/source_user.png';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { NumberInput } from '../../../../common/NumberInput';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { useWired } from '../../../../hooks';
import { WiredFurniSelectionSourceRow } from '../WiredFurniSelectionSourceRow';
import {
    FURNI_SOURCES,
    getServerSlotSources,
    sortWiredSourceOptions,
    USER_SOURCES,
    useAvailableUserSources,
    WiredSourcesSelector
} from '../WiredSourcesSelector';

/** The text of a number field: empty while it holds no number. */
export const cinematicNumberText = (value: number): number | string => (Number.isFinite(value) ? value : '');

/** A labelled number field (AIR NumberInputParam). */
export const CinematicNumberField: FC<{
    label: string;
    value: number | string;
    min: number;
    max: number;
    step?: number;
    disabled?: boolean;
    testId: string;
    onChange: (value: number, text: string) => void;
}> = ({ label, value, min, max, step = 1, disabled = false, testId, onChange }) => (
    <label className="flex items-center gap-1">
        <Text className="min-w-0 flex-1">{label}</Text>
        <NumberInput
            aria-label={label}
            className="form-control form-control-sm"
            data-testid={testId}
            disabled={disabled}
            max={max}
            min={min}
            step={step}
            style={{ width: 72 }}
            value={value}
            onChange={(event) => onChange(event.target.valueAsNumber, event.target.value)}
        />
    </label>
);

/** A labelled checkbox (AIR createCheckboxOption). */
export const CinematicCheck: FC<{
    label: string;
    checked: boolean;
    disabled?: boolean;
    testId: string;
    children?: ReactNode;
    onChange: (checked: boolean) => void;
}> = ({ label, checked, disabled = false, testId, children = null, onChange }) => (
    <div className="flex flex-col gap-1">
        <label className={`flex items-center gap-1 cursor-pointer ${disabled ? 'opacity-50' : ''}`}>
            <Checkbox aria-label={label} checked={checked} data-testid={testId} disabled={disabled} onCheckedChange={onChange} />
            <Text>{label}</Text>
        </label>
        {children && <div className="ml-5 flex flex-col gap-1">{children}</div>}
    </div>
);

/** The users whose camera the box drives (AIR userSelectionTitle wiredfurni.params.cinematic.viewers). */
export const CinematicViewersSelector: FC<{ source: number; slot?: number; onChange: (source: number) => void }> = ({ source, slot = 0, onChange }) => (
    <WiredSourcesSelector showUsers={true} userSlot={slot} userSource={source} usersTitle="wiredfurni.params.cinematic.viewers" onChangeUsers={onChange} />
);

interface CinematicMergedSourceProps {
    /** The row's title: a text key with its English fallback. */
    titleKey: string;
    titleFallback: string;
    isUser: boolean;
    furniSource: number;
    userSource: number;
    furniSlot: number;
    userSlot: number;
    /** Furni sources offered when the server lists none for the slot (the picked furni first by default). */
    furniFallback?: { value: number; label: string }[];
    disabled?: boolean;
    testId: string;
    onIsUserChange: (isUser: boolean) => void;
    onFurniSourceChange: (source: number) => void;
    onUserSourceChange: (source: number) => void;
}

/**
 * One merged selection ([furni slot, user slot], AIR mergedSelections): the furni / user toggle, then the source row of
 * the chosen kind. The box's int param says which kind it is.
 */
export const CinematicMergedSource: FC<CinematicMergedSourceProps> = (props) => {
    const {
        titleKey,
        titleFallback,
        isUser,
        furniSource,
        userSource,
        furniSlot,
        userSlot,
        furniFallback = FURNI_SOURCES,
        disabled = false,
        testId,
        onIsUserChange,
        onFurniSourceChange,
        onUserSourceChange
    } = props;
    const { trigger = null } = useWired('trigger');
    const furniOptions = useMemo(() => {
        const listed = !!trigger?.inputSourcesConf?.furniAllowed?.[furniSlot]?.length;
        const options = getServerSlotSources(trigger, 'furni', furniSlot, furniFallback);

        return listed ? options : sortWiredSourceOptions(options, 'furni');
    }, [trigger, furniSlot, furniFallback]);
    const userSlotOptions = useMemo(() => sortWiredSourceOptions(getServerSlotSources(trigger, 'users', userSlot, USER_SOURCES), 'users'), [trigger, userSlot]);
    const userOptions = useAvailableUserSources(trigger, userSlotOptions);

    return (
        <NativeTextTree>
            <fieldset className={`m-0 border-0 p-0 ${disabled ? 'opacity-50' : ''}`} data-testid={testId} disabled={disabled}>
                <WiredFurniSelectionSourceRow
                    headerContent={
                        <div className="octane-wired__give-var-targets">
                            {[
                                { key: 'furni', icon: sourceFurniIcon, user: false },
                                { key: 'user', icon: sourceUserIcon, user: true }
                            ].map((button) => {
                                const label = LocalizeText(`wiredfurni.params.sources.${button.user ? 'users' : 'furni'}.title`);

                                return (
                                    <Hint key={button.key} content={label}>
                                        <BaseButton
                                            aria-label={label}
                                            className={`octane-wired__give-var-target octane-wired__give-var-target--${button.key} ${isUser === button.user ? 'is-active' : ''}`}
                                            data-testid={`${testId}-${button.key}`}
                                            type="button"
                                            onClick={() => onIsUserChange(button.user)}
                                        >
                                            <img alt={button.key} src={button.icon} />
                                        </BaseButton>
                                    </Hint>
                                );
                            })}
                        </div>
                    }
                    options={isUser ? userOptions : furniOptions}
                    selectionActive={false}
                    selectionCount={0}
                    selectionEnabledValues={[]}
                    selectionKind="primary"
                    selectionLimit={0}
                    showSelectionToggle={false}
                    title={localizeWithFallback(titleKey, titleFallback)}
                    titleIsLiteral={true}
                    value={isUser ? userSource : furniSource}
                    onChange={(value) => (isUser ? onUserSourceChange(value) : onFurniSourceChange(value))}
                />
            </fieldset>
        </NativeTextTree>
    );
};

/** Furni sources of a variable's holder: no picked furni (the picks belong to the box's main selection). */
export const CINEMATIC_HOLDER_FURNI_SOURCES = [
    { value: 0, label: 'wiredfurni.params.sources.furni.0' },
    { value: 200, label: 'wiredfurni.params.sources.furni.200' },
    { value: 201, label: 'wiredfurni.params.sources.furni.201' }
];

/** "Duration (ms)" and the other shared labels. */
export const cinematicText = (key: string, fallback: string): string => localizeWithFallback(`wiredfurni.params.cinematic.${key}`, fallback);
