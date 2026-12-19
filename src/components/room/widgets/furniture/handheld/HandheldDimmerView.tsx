import { type CSSProperties, type FC, useState } from 'react';
import { ColorUtils, FurnitureDimmerUtilities, LocalizeText, localizeWithFallback } from '../../../../../api';
import offImage from '../../../../../assets/images/room-widgets/dimmer-widget/air-info.png';
import { HexColorField } from '../../../../../common/HexColorField';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../../common/ToggleButton';
import type { FurnitureDimmerLayoutProps } from '../FurnitureDimmerView';
import { HandheldFurniButton, HandheldFurniCheckRow, HandheldFurniSlider, HandheldFurniToolPanel } from './HandheldFurniWidgetParts';

/**
 * The moodlight on a phone: a low glass panel over the toolbar strip (at the right edge on its side), so the room it
 * lights stays in view. The three presets as pills, the seven colours as round swatches a finger wide (or the colour
 * field of the free colour mode), brightness on a slider with a big knob, "background only" as a row, and Apply /
 * On-Off pinned below. While the dimmer is off only the off text and "On" remain, as on the desktop.
 * FurnitureDimmerLayout hands the very same props and handlers here.
 */
export const HandheldDimmerView: FC<FurnitureDimmerLayoutProps> = ({
    presetIds,
    isOn,
    selectedPresetId,
    selectedColor,
    selectedBrightness,
    selectedEffectId,
    freeColorMode,
    keepLightsEnabled = false,
    selectedKeepLights = false,
    onSelectKeepLights,
    hexColorEnabled = false,
    onClose,
    onSelectPreset,
    onSelectColor,
    onSelectBrightness,
    onSelectEffect,
    onApply,
    onToggle
}) => {
    const title = LocalizeText('widget.dimmer.title');
    const brightnessLabel = LocalizeText('widget.backgroundcolor.lightness');
    const colourHex = ColorUtils.makeColorNumberHex(selectedColor);
    const [hexValid, setHexValid] = useState(true);

    return (
        <NativeTextTree>
            <HandheldFurniToolPanel
                actions={
                    <>
                        <HandheldFurniButton disabled={!isOn || (hexColorEnabled && !hexValid)} tone="primary" onClick={onApply}>
                            {LocalizeText('widget.dimmer.button.apply')}
                        </HandheldFurniButton>
                        <HandheldFurniButton tone={isOn ? 'danger' : 'primary'} onClick={onToggle}>
                            {LocalizeText(isOn ? 'widget.dimmer.button.off' : 'widget.dimmer.button.on')}
                        </HandheldFurniButton>
                    </>
                }
                picture={
                    <span
                        aria-hidden="true"
                        className="octane-handheld-fw__lamp"
                        data-on={isOn || undefined}
                        style={
                            {
                                '--fw-colour': colourHex,
                                '--fw-glow': `${Math.round(FurnitureDimmerUtilities.scaleBrightness(selectedBrightness))}%`
                            } as CSSProperties
                        }
                    />
                }
                subtitle={
                    isOn
                        ? `${FurnitureDimmerUtilities.scaleBrightness(selectedBrightness)}%`
                        : localizeWithFallback('octane.handheld.furni_widgets.dimmer_off', 'Off')
                }
                title={title}
                tool="dimmer"
                onClose={onClose}
            >
                {isOn ? (
                    <>
                        <div
                            aria-label={localizeWithFallback('octane.handheld.furni_widgets.presets', 'Presets')}
                            className="octane-handheld-fw__pills"
                            role="group"
                        >
                            {presetIds.map((presetId) => (
                                <ToggleButton
                                    key={presetId}
                                    className="octane-handheld-fw__pill"
                                    pressed={selectedPresetId === presetId}
                                    onPressedChange={() => onSelectPreset(presetId)}
                                >
                                    {LocalizeText(`widget.dimmer.tab.${presetId}`)}
                                </ToggleButton>
                            ))}
                        </div>
                        {freeColorMode ? (
                            <label className="octane-handheld-fw__colour-field">
                                <span className="octane-handheld-fw__label">{localizeWithFallback('octane.handheld.furni_widgets.colour', 'Colour')}</span>
                                <input
                                    className="octane-handheld-fw__colour-input"
                                    type="color"
                                    value={colourHex}
                                    onChange={(event) => onSelectColor(ColorUtils.convertFromHex(event.target.value))}
                                />
                            </label>
                        ) : (
                            <div
                                aria-label={localizeWithFallback('octane.handheld.furni_widgets.colour', 'Colour')}
                                className="octane-handheld-fw__swatches"
                                role="group"
                            >
                                {FurnitureDimmerUtilities.AVAILABLE_COLORS.map((value, index) => (
                                    <ToggleButton
                                        key={value}
                                        aria-label={FurnitureDimmerUtilities.HTML_COLORS[index]}
                                        className="octane-handheld-fw__swatch"
                                        pressed={value === selectedColor}
                                        style={{ '--fw-colour': FurnitureDimmerUtilities.HTML_COLORS[index] } as CSSProperties}
                                        onPressedChange={() => onSelectColor(value)}
                                    />
                                ))}
                            </div>
                        )}
                        {hexColorEnabled && (
                            <HexColorField
                                className="octane-handheld-fw__colour-field"
                                inputClassName="octane-handheld-fw__hex-input"
                                labelClassName="octane-handheld-fw__label"
                                value={selectedColor}
                                onChange={onSelectColor}
                                onValidityChange={setHexValid}
                            />
                        )}
                        <HandheldFurniSlider
                            label={brightnessLabel}
                            max={FurnitureDimmerUtilities.MAX_BRIGHTNESS}
                            min={FurnitureDimmerUtilities.MIN_BRIGHTNESS}
                            step={1}
                            value={selectedBrightness}
                            valueText={`${FurnitureDimmerUtilities.scaleBrightness(selectedBrightness)}%`}
                            onChange={onSelectBrightness}
                        />
                        <HandheldFurniCheckRow
                            checked={selectedEffectId === 2}
                            hint={LocalizeText('widget.dimmer.info')}
                            label={LocalizeText('widget.dimmer.type.checkbox')}
                            onChange={(checked) => onSelectEffect(checked ? 2 : 1)}
                        />
                        {keepLightsEnabled && (
                            <HandheldFurniCheckRow
                                checked={selectedKeepLights}
                                label={localizeWithFallback('widget.dimmer.keep_lights', 'Keep furniture lights unchanged')}
                                onChange={(checked) => onSelectKeepLights?.(checked)}
                            />
                        )}
                    </>
                ) : (
                    <div className="octane-handheld-fw__off">
                        <img alt="" className="octane-handheld-fw__off-image" draggable={false} src={offImage} />
                        <p className="octane-handheld-fw__text">{LocalizeText('widget.dimmer.info.off')}</p>
                    </div>
                )}
            </HandheldFurniToolPanel>
        </NativeTextTree>
    );
};
