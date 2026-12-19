import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import {
    type IWiredVariableFxParams,
    type IWiredVariableFxTokens,
    localizeWithFallback,
    randomizeWiredVariableFxPreview,
    WIRED_FX_PREVIEW_HEIGHT,
    WIRED_FX_PREVIEW_START,
    WIRED_FX_PREVIEW_WIDTH,
    WiredVariableFxVisualizer,
    wiredVariableFxPreviewConfig,
    wiredVariableFxPreviewStatus,
    wiredVariableFxPreviewZoom
} from '../../../../api';
import randomizeIcon from '../../../../assets/images/wired/var/variablefx_randomize.png';
import { Text } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';

export interface WiredVariableFxPreviewProps {
    category: number;
    params: IWiredVariableFxParams;
    tokens: IWiredVariableFxTokens;
}

/**
 * AIR's preview block (VariableFxPreviewBlockPreset): the fx being edited, drawn by the room's own
 * painter into a 280 x 96 box at twice its size when it fits, with the zoom at the top right and a
 * button that picks another value at the bottom right.
 */
export const WiredVariableFxPreview: FC<WiredVariableFxPreviewProps> = (props) => {
    const { category, params, tokens } = props;
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const visualizerRef = useRef<WiredVariableFxVisualizer | null>(null);
    const [preview, setPreview] = useState(WIRED_FX_PREVIEW_START);
    const [zoom, setZoom] = useState(1);

    const config = useMemo(() => wiredVariableFxPreviewConfig(category, params, tokens), [category, params, tokens]);
    const status = useMemo(() => wiredVariableFxPreviewStatus(preview, category, params), [preview, category, params]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext?.('2d') ?? null;

        if (!canvas || !context) return undefined;

        if (!visualizerRef.current) visualizerRef.current = new WiredVariableFxVisualizer();

        const visualizer = visualizerRef.current;
        let frameHandle = 0;
        let drawnUpdate = -1;
        let drawnSource: CanvasImageSource | null = null;

        const draw = () => {
            const now = performance.now();

            visualizer.update(now);

            const frame = visualizer.frame;

            if (!frame) {
                context.clearRect(0, 0, canvas.width, canvas.height);
                drawnSource = null;
            } else if (frame.updateId !== drawnUpdate || frame.source !== drawnSource) {
                const scale = wiredVariableFxPreviewZoom(frame.width, frame.height);

                context.clearRect(0, 0, canvas.width, canvas.height);
                context.imageSmoothingEnabled = false;
                context.drawImage(
                    frame.source,
                    Math.round((canvas.width - frame.width * scale) / 2),
                    Math.round((canvas.height - frame.height * scale) / 2),
                    frame.width * scale,
                    frame.height * scale
                );
                drawnUpdate = frame.updateId;
                drawnSource = frame.source;
                setZoom(scale);
            }

            frameHandle = requestAnimationFrame(draw);
        };

        visualizer.setData(config, status, false, performance.now());
        draw();

        return () => cancelAnimationFrame(frameHandle);
    }, [config, status]);

    const randomize = () => setPreview((previous) => randomizeWiredVariableFxPreview(previous, category, params));
    const randomizeLabel = localizeWithFallback('wiredfurni.params.variablefx.preview.randomize', 'Randomize');

    return (
        <NativeTextTree>
            <div className="octane-wired-fx-editor__preview" data-testid="fx-preview">
                <Text bold className="octane-wired-fx-editor__preview-title">
                    {localizeWithFallback('wiredfurni.params.variablefx.preview', 'Preview:')}
                </Text>
                <Text className="octane-wired-fx-editor__preview-zoom">
                    {localizeWithFallback('wiredfurni.params.variablefx.preview.zoom', `zoom: ${zoom}`, ['level'], [String(zoom)])}
                </Text>
                <canvas ref={canvasRef} className="octane-wired-fx-editor__preview-canvas" height={WIRED_FX_PREVIEW_HEIGHT} width={WIRED_FX_PREVIEW_WIDTH} />
                <Hint content={randomizeLabel}>
                    <BaseButton
                        aria-label={randomizeLabel}
                        className="octane-wired-fx-editor__preview-randomize"
                        data-testid="fx-randomize"
                        onClick={randomize}
                    >
                        <img alt="" src={randomizeIcon} />
                    </BaseButton>
                </Hint>
            </div>
        </NativeTextTree>
    );
};
