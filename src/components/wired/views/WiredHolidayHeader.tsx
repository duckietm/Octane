import { type FC, useEffect, useRef } from 'react';
import {
    isWiredHolidayShaded,
    isWiredNewYear,
    WIRED_HOLIDAY_FPS,
    WIRED_NEW_YEAR_SHOW,
    WIRED_WINTER_SHOW,
    wiredHolidaySnow,
    wiredHolidaySpark
} from '../../../api/wired/WiredHolidayHeader';
import celebrationUrl from '../../../assets/images/wired/themes/holidays/celebration.png';
import cityUrl from '../../../assets/images/wired/themes/holidays/city.png';
import fireworksUrl from '../../../assets/images/wired/themes/holidays/fireworks.png';
import shadeUrl from '../../../assets/images/wired/themes/holidays/shade.png';
import skyUrl from '../../../assets/images/wired/themes/holidays/sky.png';
import snowUrl from '../../../assets/images/wired/themes/holidays/snow.png';

const SNOW_MARGIN = 16;
/** How strong the New Year fireworks stay behind the box name. */
const BEHIND_TITLE_ALPHA = 0.2;

const load = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = url;
    });

/** Where the box name lies on the canvas, in the canvas' own pixels. */
const titleBounds = (canvas: HTMLCanvasElement) => {
    const frame = canvas.getBoundingClientRect();
    const scale = frame.width > 0 ? canvas.width / frame.width : 1;
    const range = document.createRange();
    let left = canvas.width;
    let top = canvas.height;
    let right = 0;
    let bottom = 0;

    for (const element of canvas.parentElement?.querySelectorAll('.octane-wired__summary-kind, .octane-wired__summary-title') ?? []) {
        range.selectNodeContents(element);

        const box = range.getBoundingClientRect();

        if (!box.width) continue;

        left = Math.min(left, (box.left - frame.left) * scale);
        top = Math.min(top, (box.top - frame.top) * scale);
        right = Math.max(right, (box.right - frame.left) * scale);
        bottom = Math.max(bottom, (box.bottom - frame.top) * scale);
    }

    return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
};

/** The night sky with snow and fireworks behind the box name; it stands still for who asked for less motion. */
export const WiredHolidayHeader: FC<{ hasSelector: boolean }> = ({ hasSelector }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');

        if (!canvas || !context) return;

        const newYear = isWiredNewYear(new Date());
        const show = newYear ? WIRED_NEW_YEAR_SHOW : WIRED_WINTER_SHOW;
        const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        let request = 0;
        let lastFrame = -1;
        let disposed = false;

        const draw = (images: HTMLImageElement[], frame: number) => {
            const [scene, sparks, snow, shade] = images;
            const width = Math.min(canvas.clientWidth, scene.width - SNOW_MARGIN);
            const height = Math.min(canvas.clientHeight, scene.height);

            if (width <= 0 || height <= 0) return;
            if (canvas.width !== width) canvas.width = width;
            if (canvas.height !== height) canvas.height = height;

            context.drawImage(scene, scene.width - width, scene.height - height, width, height, 0, 0, width, height);

            const title = titleBounds(canvas);
            const spark = wiredHolidaySpark(show, frame);

            if (spark) {
                const { frameWidth, frameHeight } = show;

                const drawSpark = () =>
                    context.drawImage(
                        sparks,
                        spark.sourceX,
                        spark.sourceY,
                        frameWidth,
                        frameHeight,
                        width - spark.fromRight,
                        show.top,
                        frameWidth,
                        frameHeight
                    );

                if (newYear && title.width > 0) {
                    context.save();
                    context.beginPath();
                    context.rect(0, 0, width, height);
                    context.rect(title.left, title.top, title.width, title.height);
                    context.clip('evenodd');
                    drawSpark();
                    context.restore();
                    context.save();
                    context.beginPath();
                    context.rect(title.left, title.top, title.width, title.height);
                    context.clip();
                    context.globalAlpha = BEHIND_TITLE_ALPHA;
                    drawSpark();
                    context.restore();
                } else {
                    drawSpark();
                }
            }

            for (let layer = 0; layer < show.snowLayers; layer++) {
                const { sourceX, sourceY } = wiredHolidaySnow(layer, frame, height);

                context.drawImage(snow, sourceX, sourceY, width, height, 0, 0, width, height);
            }

            if (!newYear && isWiredHolidayShaded(title.width, width, height, hasSelector)) context.drawImage(shade, width - shade.width, height - shade.height);
        };

        Promise.all([newYear ? cityUrl : skyUrl, newYear ? celebrationUrl : fireworksUrl, snowUrl, shadeUrl].map(load))
            .then((images) => {
                const step = (now: number) => {
                    if (disposed) return;

                    const frame = still ? 0 : Math.floor((now * WIRED_HOLIDAY_FPS) / 1000);

                    if (frame !== lastFrame) {
                        lastFrame = frame;
                        draw(images, frame);
                    }

                    if (!still) request = requestAnimationFrame(step);
                };

                step(performance.now());
            })
            .catch(() => undefined);

        return () => {
            disposed = true;
            cancelAnimationFrame(request);
        };
    }, [hasSelector]);

    return <canvas ref={canvasRef} className="octane-wired__holiday-header" />;
};
