import { type FC, useEffect, useRef } from 'react';
import {
    LIVECAM_CURTAIN_MS,
    type LivecamCurtainTile,
    livecamCurtainTiles,
    livecamCurtainTileWidth,
    moveLivecamCurtain
} from '../../api/livecam/LivecamCurtain';

const FILL = '#17415f';
const LIGHT_EDGE = '#22597f';
const DARK_EDGE = '#0f2e45';

const prefersStill = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Every tile is drawn half a pixel over its neighbours, so no light shines through the seams. */
const draw = (canvas: HTMLCanvasElement, tiles: LivecamCurtainTile[]) => {
    const context = canvas.getContext('2d');

    if (!context) return;

    const ratio = canvas.width / Math.max(1, canvas.clientWidth);
    const half = livecamCurtainTileWidth(canvas.clientWidth) / 2;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    context.fillStyle = FILL;
    context.lineWidth = 2;

    for (const { x, y, size } of tiles) {
        if (size <= 0) continue;

        const w = half * size;
        const h = w / 2;

        context.beginPath();
        context.moveTo(x, y - h - 0.5);
        context.lineTo(x + w + 1, y);
        context.lineTo(x, y + h + 0.5);
        context.lineTo(x - w - 1, y);
        context.closePath();
        context.fill();

        if (w < 4) continue;

        context.strokeStyle = LIGHT_EDGE;
        context.beginPath();
        context.moveTo(x - w + 3, y);
        context.lineTo(x, y - h + 1.5);
        context.lineTo(x + w - 3, y);
        context.stroke();
        context.strokeStyle = DARK_EDGE;
        context.beginPath();
        context.moveTo(x - w + 3, y);
        context.lineTo(x, y + h - 1.5);
        context.lineTo(x + w - 3, y);
        context.stroke();
    }
};

/** Floor tiles that sweep over the room while the livecam changes rooms. Who asked for less motion gets a plain fade. */
export const LivecamCurtainView: FC<{ closed: boolean }> = ({ closed }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const tilesRef = useRef<LivecamCurtainTile[]>([]);
    const closedRef = useRef(closed);
    const still = prefersStill();

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas) return;

        const fitCanvas = () => {
            const ratio = Math.min(2, window.devicePixelRatio || 1);

            canvas.width = Math.round(canvas.clientWidth * ratio);
            canvas.height = Math.round(canvas.clientHeight * ratio);
            tilesRef.current = livecamCurtainTiles(canvas.clientWidth, canvas.clientHeight, closedRef.current || still ? 1 : 0);
            draw(canvas, tilesRef.current);
        };

        fitCanvas();
        window.addEventListener('resize', fitCanvas);

        return () => window.removeEventListener('resize', fitCanvas);
    }, [still]);

    useEffect(() => {
        if (closedRef.current === closed) return;

        closedRef.current = closed;

        if (still) return;

        const start = performance.now();
        let frame = 0;
        const step = () => {
            const over = moveLivecamCurtain(tilesRef.current, closed, Math.min(1, (performance.now() - start) / LIVECAM_CURTAIN_MS));

            if (canvasRef.current) draw(canvasRef.current, tilesRef.current);

            if (!over) frame = window.requestAnimationFrame(step);
        };

        frame = window.requestAnimationFrame(step);

        return () => window.cancelAnimationFrame(frame);
    }, [closed, still]);

    return <canvas ref={canvasRef} className={`octane-livecam__curtain${still ? ' is-still' : ''}${closed ? ' is-closed' : ''}`} />;
};
