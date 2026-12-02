import { FC, useEffect, useRef } from 'react';

import { OFFICIAL_SNOWWAR_SPRITE_SCALE, PROP_ANCHOR_Y, PROP_BOX_H, PROP_BOX_W, TILE_HALF_H, drawCustomProp, getArenaPropAssetUrl, getOfficialSnowWarSprite, loadSnowWarImage } from './SnowWarArenaScene';

// Paint the original bitmap and its original shadow into a per-tile canvas.
export const SnowWarClassicPropSprite: FC<{ name: string; rotation: number; opacity?: number }> = ({ name, rotation, opacity }) =>
{
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() =>
    {
        const context = ref.current?.getContext('2d');
        if (!context) return;

        let cancelled = false;
        const fallback = () =>
        {
            context.clearRect(0, 0, PROP_BOX_W, PROP_BOX_H);
            drawCustomProp(context, name, PROP_BOX_W / 2, PROP_ANCHOR_Y, rotation);
        };
        const sprite = getOfficialSnowWarSprite(name, rotation);
        if (!sprite)
        {
            fallback();
            return;
        }

        const render = async () =>
        {
            try
            {
                const [image, shadow] = await Promise.all([
                    loadSnowWarImage(getArenaPropAssetUrl(sprite.image)),
                    sprite.shadow ? loadSnowWarImage(getArenaPropAssetUrl(sprite.shadow)) : Promise.resolve(null),
                ]);
                if (cancelled) return;

                context.clearRect(0, 0, PROP_BOX_W, PROP_BOX_H);
                context.imageSmoothingEnabled = false;
                const baseY = PROP_ANCHOR_Y + TILE_HALF_H;
                if (shadow)
                {
                    const shadowWidth = Math.round(shadow.naturalWidth * OFFICIAL_SNOWWAR_SPRITE_SCALE);
                    const shadowHeight = Math.round(shadow.naturalHeight * OFFICIAL_SNOWWAR_SPRITE_SCALE);
                    context.drawImage(
                        shadow,
                        Math.round((PROP_BOX_W - shadowWidth) / 2),
                        Math.round(baseY + 4 - shadowHeight),
                        shadowWidth,
                        shadowHeight);
                }

                const width = Math.round(image.naturalWidth * OFFICIAL_SNOWWAR_SPRITE_SCALE);
                const height = Math.round(image.naturalHeight * OFFICIAL_SNOWWAR_SPRITE_SCALE);
                context.drawImage(
                    image,
                    Math.round((PROP_BOX_W - width) / 2),
                    Math.round(baseY - height),
                    width,
                    height);
            }
            catch
            {
                if (!cancelled) fallback();
            }
        };
        void render();
        return () =>
        {
            cancelled = true;
        };
    }, [name, rotation]);
    return <canvas ref={ref} width={PROP_BOX_W} height={PROP_BOX_H} className="snowwar-classic-prop-canvas" style={opacity != null ? { opacity } : undefined} />;
};
