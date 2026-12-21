import type { FC } from 'react';
import { localizeWithFallback } from '../../../api';
import { Checkbox } from '../../../common/Checkbox';
import { CollapsibleSection } from '../../../common/CollapsibleSection';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { Text } from '../../../common/Text';

export interface WiredUIOptionSectionProps {
    /** Key and English fallback of the section title. */
    titleKey: string;
    titleFallback: string;
    /** Key and English fallback of the checkbox label. */
    labelKey: string;
    labelFallback: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    defaultOpen?: boolean;
    testId?: string;
}

/** The one-checkbox section of the Wired UI boxes (window group match, close existing window). */
export const WiredUIOptionSection: FC<WiredUIOptionSectionProps> = (props) => {
    const { titleKey, titleFallback, labelKey, labelFallback, checked, onChange, defaultOpen = false, testId } = props;

    return (
        <NativeTextTree>
            <CollapsibleSection
                className="flex flex-col gap-1"
                defaultOpen={defaultOpen}
                title={<Text bold>{localizeWithFallback(titleKey, titleFallback)}</Text>}
            >
                <label className="flex items-center gap-1 cursor-pointer" data-testid={testId}>
                    <Checkbox checked={checked} onCheckedChange={(next) => onChange(!!next)} />
                    <Text>{localizeWithFallback(labelKey, labelFallback)}</Text>
                </label>
            </CollapsibleSection>
        </NativeTextTree>
    );
};
