import { type CSSProperties, type FC, useState } from 'react';
import { LocalizeText } from '../../../../../api';
import { type BackgroundTonerChannel, type BackgroundTonerToRgb, backgroundTonerTrackGradient } from '../../../../../api/room/widgets/BackgroundTonerTracks';
import { HexColorField } from '../../../../../common/HexColorField';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { HandheldFurniButton, HandheldFurniSlider, HandheldFurniToolPanel } from './HandheldFurniWidgetParts';

export interface HandheldBackgroundTonerViewProps {
    hue: number;
    saturation: number;
    lightness: number;
    /** The colour the room gets, as #rrggbb. */
    previewColour: string;
    /** The same colour as 0xRRGGBB, for the hex colour field. */
    previewRgb: number;
    /** A colour typed in the hex colour field. */
    onHexColor: (color: number) => void;
    /** The room's own conversion, so the tracks show the colours the toner will give. */
    toRgb: BackgroundTonerToRgb;
    onHue: (value: number) => void;
    onSaturation: (value: number) => void;
    onLightness: (value: number) => void;
    onApply: () => void;
    onToggle: () => void;
    onClose: () => void;
}

const CHANNELS: [BackgroundTonerChannel, string][] = [
    ['hue', 'widget.backgroundcolor.hue'],
    ['saturation', 'widget.backgroundcolor.saturation'],
    ['lightness', 'widget.backgroundcolor.lightness']
];

/**
 * The background toner on a phone: a low glass panel over the toolbar strip (at the right edge on its side), the colour
 * it makes in the head, and hue, saturation and lightness as sliders whose tracks are painted with the colours they run
 * through. Apply and On/Off pinned below, the desktop's own handlers.
 */
export const HandheldBackgroundTonerView: FC<HandheldBackgroundTonerViewProps> = ({
    hue,
    saturation,
    lightness,
    previewColour,
    previewRgb,
    onHexColor,
    toRgb,
    onHue,
    onSaturation,
    onLightness,
    onApply,
    onToggle,
    onClose
}) => {
    const [hexValid, setHexValid] = useState(true);
    const values: Record<BackgroundTonerChannel, number> = { hue, saturation, lightness };
    const setters: Record<BackgroundTonerChannel, (value: number) => void> = { hue: onHue, saturation: onSaturation, lightness: onLightness };

    return (
        <NativeTextTree>
            <HandheldFurniToolPanel
                actions={
                    <>
                        <HandheldFurniButton disabled={!hexValid} tone="primary" onClick={onApply}>
                            {LocalizeText('widget.backgroundcolor.button.apply')}
                        </HandheldFurniButton>
                        <HandheldFurniButton onClick={onToggle}>{LocalizeText('widget.backgroundcolor.button.on')}</HandheldFurniButton>
                    </>
                }
                picture={<span aria-hidden="true" className="octane-handheld-fw__preview" style={{ '--fw-colour': previewColour } as CSSProperties} />}
                subtitle={LocalizeText('widget.backgroundcolor.info')}
                title={LocalizeText('widget.backgroundcolour.title')}
                tool="toner"
                onClose={onClose}
            >
                <HexColorField
                    className="octane-handheld-fw__colour-field"
                    inputClassName="octane-handheld-fw__hex-input"
                    labelClassName="octane-handheld-fw__label"
                    value={previewRgb}
                    onChange={onHexColor}
                    onValidityChange={setHexValid}
                />
                {CHANNELS.map(([channel, key]) => (
                    <HandheldFurniSlider
                        key={channel}
                        label={LocalizeText(key)}
                        max={255}
                        min={0}
                        step={1}
                        trackStyle={{ backgroundImage: backgroundTonerTrackGradient(channel, hue, saturation, lightness, toRgb) }}
                        value={values[channel]}
                        valueText={String(values[channel])}
                        onChange={setters[channel]}
                    />
                ))}
            </HandheldFurniToolPanel>
        </NativeTextTree>
    );
};
