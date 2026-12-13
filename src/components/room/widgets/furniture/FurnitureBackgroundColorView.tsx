import { ColorConverter } from '@octane/renderer';
import { FC, useMemo, useState } from 'react';
import { ColorUtils, LocalizeText } from '../../../../api';
import { Button, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Slider, Text } from '../../../../common';
import { useFurnitureBackgroundColorWidget } from '../../../../hooks';
import '../../../../css/room/FurniWindowsAAir.css';
import { HANDHELD_ENLARGE_FRAME_SCALE, HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { HexColorField } from '../../../../common/HexColorField';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldBackgroundTonerView } from './handheld/HandheldBackgroundTonerView';

export const FurnitureBackgroundColorView: FC<{}> = (props) => {
    const {
        objectId = -1,
        hue = 0,
        saturation = 0,
        lightness = 0,
        setHue = null,
        setSaturation = null,
        setLightness = null,
        applyToner = null,
        toggleToner = null,
        onClose = null
    } = useFurnitureBackgroundColorWidget();

    const previewColor = useMemo(() => {
        const hsl = ColorUtils.eight_bitVals_to_int(0, hue, saturation, lightness);

        return ColorConverter.hslToRGB(hsl);
    }, [hue, saturation, lightness]);

    const [hexValid, setHexValid] = useState(true);

    // A typed colour becomes the three values the toner stores; the sliders and the preview follow.
    const setHexColor = (color: number) => {
        const hsl = ColorConverter.rgbToHSL(color);

        setHue((hsl >> 16) & 0xff);
        setSaturation((hsl >> 8) & 0xff);
        setLightness(hsl & 0xff);
    };

    const isHandheld = useIsHandheld();

    if (objectId === -1) return null;

    if (isHandheld)
        return (
            <HandheldBackgroundTonerView
                hue={hue}
                lightness={lightness}
                previewColour={ColorUtils.makeColorNumberHex(previewColor)}
                previewRgb={previewColor}
                onHexColor={setHexColor}
                saturation={saturation}
                toRgb={(hsl) => ColorConverter.hslToRGB(hsl)}
                onApply={applyToner}
                onClose={onClose}
                onHue={(value) => setHue(value)}
                onLightness={(value) => setLightness(value)}
                onSaturation={(value) => setSaturation(value)}
                onToggle={toggleToner}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView
                handheldPeek={{ label: LocalizeText('widget.backgroundcolour.title') }}
                handheldScale={HANDHELD_TOUCH_FRAME_SCALE}
                handheldMaxScale={HANDHELD_ENLARGE_FRAME_SCALE}
                className="octane-room-widget-background-color"
                theme="primary-slim"
            >
                <OctaneCardHeaderView headerText={LocalizeText('widget.backgroundcolour.title')} onCloseClick={onClose} />
                <OctaneCardContentView classNames={['bgcolor-widget-content']} overflow="hidden">
                    <div className="bgcolor-widget-panel">
                        <div className="bgcolor-widget-top">
                            <Text className="bgcolor-widget-info">{LocalizeText('widget.backgroundcolor.info')}</Text>
                            <div className="bgcolor-widget-preview" style={{ backgroundColor: ColorUtils.makeColorNumberHex(previewColor) }} />
                        </div>
                        <HexColorField
                            className="bgcolor-widget-hex"
                            inputClassName="bgcolor-widget-hex-input"
                            labelClassName="bgcolor-widget-label"
                            value={previewColor}
                            onChange={setHexColor}
                            onValidityChange={setHexValid}
                        />
                        <div className="bgcolor-widget-slider-group">
                            <Text fontWeight="bold" className="bgcolor-widget-label">
                                {LocalizeText('widget.backgroundcolor.hue')}
                            </Text>
                            <div className="bgcolor-widget-slider-shell">
                                <Slider
                                    disabledButton
                                    max={255}
                                    min={0}
                                    step={1}
                                    thumbClassName="bgcolor-widget-slider-thumb"
                                    trackClassName="bgcolor-widget-slider-track"
                                    value={hue}
                                    onChange={(value) => setHue(value as number)}
                                />
                            </div>
                        </div>
                        <div className="bgcolor-widget-slider-group">
                            <Text fontWeight="bold" className="bgcolor-widget-label">
                                {LocalizeText('widget.backgroundcolor.saturation')}
                            </Text>
                            <div className="bgcolor-widget-slider-shell">
                                <Slider
                                    disabledButton
                                    max={255}
                                    min={0}
                                    step={1}
                                    thumbClassName="bgcolor-widget-slider-thumb"
                                    trackClassName="bgcolor-widget-slider-track"
                                    value={saturation}
                                    onChange={(value) => setSaturation(value as number)}
                                />
                            </div>
                        </div>
                        <div className="bgcolor-widget-slider-group">
                            <Text fontWeight="bold" className="bgcolor-widget-label">
                                {LocalizeText('widget.backgroundcolor.lightness')}
                            </Text>
                            <div className="bgcolor-widget-slider-shell">
                                <Slider
                                    disabledButton
                                    max={255}
                                    min={0}
                                    step={1}
                                    thumbClassName="bgcolor-widget-slider-thumb"
                                    trackClassName="bgcolor-widget-slider-track"
                                    value={lightness}
                                    onChange={(value) => setLightness(value as number)}
                                />
                            </div>
                        </div>
                    </div>
                    <div className="bgcolor-widget-actions">
                        <Button classNames={['bgcolor-widget-button']} disabled={!hexValid} onClick={applyToner}>
                            {LocalizeText('widget.backgroundcolor.button.apply')}
                        </Button>
                        <Button classNames={['bgcolor-widget-button']} onClick={toggleToner}>
                            {LocalizeText('widget.backgroundcolor.button.on')}
                        </Button>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
