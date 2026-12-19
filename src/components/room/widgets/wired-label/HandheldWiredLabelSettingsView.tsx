import type { CSSProperties, FC } from 'react';
import { localizeWithFallback } from '../../../../api';
import { BaseButton } from '../../../../common/BaseButton';
import { HandheldCenterCard } from '../../../../common/handheld/HandheldCenterCard';
import { HandheldCheckRow } from '../../../../common/handheld/HandheldPageParts';
import { Radio } from '../../../../common/Radio';
import { ToggleButton } from '../../../../common/ToggleButton';

export interface HandheldWiredLabelColor {
    index: number;
    label: string;
    /** The colour as CSS (`#rrggbb`). */
    css: string;
}

export interface HandheldWiredLabelSettingsViewProps {
    colors: HandheldWiredLabelColor[];
    colorIndex: number;
    onColor: (index: number) => void;
    visibilityOptions: { value: number; label: string }[];
    visibility: number;
    onVisibility: (value: number) => void;
    /** "Keep this label always open" can only be ticked while everyone sees the label. */
    canAlwaysOpen: boolean;
    alwaysOpen: boolean;
    onAlwaysOpen: (value: boolean) => void;
    onSave: () => void;
    onClose: () => void;
}

/**
 * A wired label's settings on a phone: a centred card in the Octane handheld look (HandheldRoomTools.css) with the
 * colours as 44 px swatches beside a preview, who may see the label as two radio rows, "always open" as a check row and
 * Cancel / Ready at the bottom. WiredLabelSettingsView keeps the values and sends them.
 */
export const HandheldWiredLabelSettingsView: FC<HandheldWiredLabelSettingsViewProps> = (props) => {
    const { colors, colorIndex, onColor, visibilityOptions, visibility, onVisibility, canAlwaysOpen, alwaysOpen, onAlwaysOpen, onSave, onClose } = props;
    const colorTitle = localizeWithFallback('widget.furniture_label.settings.color', 'Label color');
    const visibilityTitle = localizeWithFallback('widget.furniture_label.settings.visibility', 'Who can see this label?');
    const current = colors.find((color) => color.index === colorIndex) ?? colors[0];

    return (
        <HandheldCenterCard
            actions={
                <>
                    <BaseButton className="octane-handheld-rx__button" data-testid="wired-label-cancel" onClick={onClose}>
                        {localizeWithFallback('generic.cancel', 'Cancel')}
                    </BaseButton>
                    <BaseButton className="octane-handheld-rx__button is-primary" data-testid="wired-label-ready" onClick={onSave}>
                        {localizeWithFallback('wiredfurni.ready', 'Ready')}
                    </BaseButton>
                </>
            }
            className="octane-handheld-wired-label"
            testId="handheld-wired-label-settings"
            title={localizeWithFallback('widget.furniture_label.settings.title', 'Label settings')}
            onClose={onClose}
        >
            <section aria-label={colorTitle} className="octane-handheld-wired-label__section">
                <div className="octane-handheld-wired-label__heading">
                    <span>{colorTitle}</span>
                    <span
                        aria-hidden="true"
                        className="octane-handheld-wired-label__preview"
                        style={{ '--octane-wired-label-color': current?.css } as CSSProperties}
                    />
                </div>
                <div className="octane-handheld-wired-label__swatches">
                    {colors.map((color) => (
                        <ToggleButton
                            key={color.index}
                            aria-label={color.label}
                            className="octane-handheld-wired-label__swatch"
                            pressed={color.index === colorIndex}
                            style={{ '--octane-wired-label-color': color.css } as CSSProperties}
                            onClick={() => onColor(color.index)}
                        />
                    ))}
                </div>
                <span className="octane-handheld-wired-label__color-name">{current?.label}</span>
            </section>
            <section aria-label={visibilityTitle} className="octane-handheld-wired-label__section">
                <div className="octane-handheld-wired-label__heading">
                    <span>{visibilityTitle}</span>
                </div>
                {visibilityOptions.map((option) => (
                    <label key={option.value} className="octane-handheld-wired-label__option">
                        <Radio
                            checked={visibility === option.value}
                            name="handheld-wired-label-visibility"
                            value={String(option.value)}
                            onCheckedChange={() => onVisibility(option.value)}
                        />
                        <span className="octane-handheld-wired-label__option-text">{option.label}</span>
                    </label>
                ))}
                <HandheldCheckRow
                    checked={alwaysOpen}
                    disabled={!canAlwaysOpen}
                    label={localizeWithFallback('widget.furniture_label.settings.always_open', 'Keep this label always open')}
                    testId="wired-label-always-open"
                    onChange={onAlwaysOpen}
                />
            </section>
        </HandheldCenterCard>
    );
};
