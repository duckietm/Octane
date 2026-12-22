import { OctaneLogger } from '@octane/renderer';
import type { Application, Container, Graphics, Sprite, Texture } from 'pixi.js';
import sleighLeftUrl from '../../assets/images/hotelview/christmas/santa_sleigh_left.png';
import sleighRightUrl from '../../assets/images/hotelview/christmas/santa_sleigh_right.png';
import {
    CHRISTMAS_FLAKE_PIXELS,
    CHRISTMAS_PIXEL,
    CHRISTMAS_PIXEL_COLORS,
    CHRISTMAS_TREE_PIXELS,
    type ChristmasPixelMap,
    christmasAuroraColumn,
    christmasBulbBrightness,
    christmasDimColor,
    christmasDriftGrowth,
    christmasFlakeCount,
    christmasGarland,
    christmasIciclePixels,
    christmasIcicles,
    christmasPixelPositions,
    christmasPixelRuns,
    christmasPresentPixels,
    christmasSleigh,
    christmasSnowBankHeights,
    christmasSnowColumn,
    christmasSnowGlints,
    christmasSwagDrop,
    createChristmasFlake,
    createChristmasGlitter,
    type IChristmasFlake,
    type IChristmasGlitter,
    outlineChristmasPixels,
    stepChristmasFlake,
    stepChristmasGlitter
} from './ChristmasScene';

/** A running Christmas layer; `destroy` stops it and frees its canvas and textures. */
export interface IHotelChristmasScene {
    destroy(): void;
}

interface FlakeSprite {
    flake: IChristmasFlake;
    sprite: Sprite;
}

interface BulbSprites {
    body: Sprite;
    glow: Sprite;
    color: number;
    index: number;
}

type Pixi = typeof import('pixi.js');

const P = CHRISTMAS_PIXEL;
const DRIFT_REDRAW_SECONDS = 0.25;
const WIRE_COLOR = 0x24452b;
/** The northern lights: a column every AURORA_STEP px, green blending into violet. */
const AURORA_STEP = P * 2;
const AURORA_GREEN = 0x3dffa2;
const AURORA_VIOLET = 0xb46cff;
const GLITTER_PER_SECOND = 80;
const GLITTER_POOL = 200;
/** Share of the glitter drawn as a small cross-shaped sparkle instead of a single pixel. */
const GLITTER_SPARKLE_SHARE = 0.25;
const SLEIGH_GLOW_COLOR = '255, 222, 140';
/** The sleigh's sheets hold this many running frames of the reindeer, played at SLEIGH_FRAMES_PER_SECOND. */
const SLEIGH_FRAMES = 6;
const SLEIGH_FRAMES_PER_SECOND = 10;
const TREE_LIGHT_COLORS = [0xff4040, 0xffd23c, 0x4aa8ff, 0xff6bd0, 0x6bff8a] as const;
const BULB_BODY: ChristmasPixelMap = ['.ww.', 'wwww', 'wwww', 'wwww', '.ww.'];
const BULB_GLOW: ChristmasPixelMap = ['..wwww..', '.wwwwww.', 'wwwwwwww', 'wwwwwwww', 'wwwwwwww', 'wwwwwwww', '.wwwwww.', '..wwww..'];
const snap = (value: number) => Math.round(value / P) * P;
const mixColor = (from: number, to: number, amount: number) => {
    const channel = (shift: number) => Math.round(((from >> shift) & 0xff) + (((to >> shift) & 0xff) - ((from >> shift) & 0xff)) * amount);

    return (channel(16) << 16) | (channel(8) << 8) | channel(0);
};

/** Draws a pixel map into `graphics` at (x, y), each art pixel P x P; `color` paints every pixel one colour (for tinting). */
const drawPixels = (graphics: Graphics, map: ChristmasPixelMap, x = 0, y = 0, color?: number): Graphics => {
    for (const run of christmasPixelRuns(map)) {
        graphics.rect(x + run.x * P, y + run.y * P, run.width * P, P).fill(color ?? CHRISTMAS_PIXEL_COLORS[run.color] ?? 0xff00ff);
    }

    return graphics;
};

/**
 * Draws the hotel view's Christmas decoration (see `ChristmasScene.ts`) with PixiJS in a see-through canvas inside
 * `host`, sized to it, as pixel art: whole pixels, nearest-neighbour textures, no smoothing. PixiJS is loaded on demand;
 * when it cannot start (no WebGL, tests) this rejects and the hotel view simply has no decoration.
 */
export const createHotelChristmasScene = async (host: HTMLElement, reducedMotion: boolean): Promise<IHotelChristmasScene> => {
    const PIXI = await import('pixi.js');
    const app: Application = new PIXI.Application();

    await app.init({
        resizeTo: host,
        backgroundAlpha: 0,
        antialias: false,
        roundPixels: true,
        autoDensity: true,
        // A whole number, so an art pixel is always a whole number of screen pixels.
        resolution: Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1))),
        preference: 'webgl'
    });

    app.canvas.setAttribute('aria-hidden', 'true');
    app.canvas.classList.add('hotelview-christmas__canvas');
    host.appendChild(app.canvas);

    const random = Math.random;
    const textures: Texture[] = [];
    const makeTexture = (shape: Graphics): Texture => {
        const texture = app.renderer.generateTexture({ target: shape, textureSourceOptions: { scaleMode: 'nearest' } });

        shape.destroy();
        textures.push(texture);

        return texture;
    };

    const flakeTextures = CHRISTMAS_FLAKE_PIXELS.map((map) => makeTexture(drawPixels(new PIXI.Graphics(), map)));
    const bulbTexture = makeTexture(drawPixels(new PIXI.Graphics(), BULB_BODY, 0, 0, 0xffffff));
    const glowTexture = makeTexture(drawPixels(new PIXI.Graphics(), BULB_GLOW, 0, 0, 0xffffff));
    const pictureTexture = (map: ChristmasPixelMap) => makeTexture(drawPixels(new PIXI.Graphics(), outlineChristmasPixels(map)));
    const treeMap = CHRISTMAS_TREE_PIXELS;
    const treeTexture = pictureTexture(treeMap);
    const presentTextures = [christmasPresentPixels('r', 'R'), christmasPresentPixels('u', 'U'), christmasPresentPixels('m', 'M')].map(pictureTexture);
    // An aurora curtain column: brightest at its bottom edge, fading upwards in steps.
    const auroraTexture = (() => {
        const shape = new PIXI.Graphics();

        for (let step = 0; step < 10; step++)
            shape.rect(0, step * P, AURORA_STEP, P).fill({ color: 0xffffff, alpha: step === 9 ? 0.55 : ((step + 1) / 10) ** 1.6 });

        return makeTexture(shape);
    })();

    const layers: Container[] = [0, 1, 2].map(() => new PIXI.Container());
    const auroraLayer = new PIXI.Container();
    const sleighLayer = new PIXI.Container();
    const glitterLayer = new PIXI.Container();
    const decor = new PIXI.Container();
    const drift = new PIXI.Graphics();
    const glintLayer = new PIXI.Container();
    const wire = new PIXI.Graphics();
    const glowLayer = new PIXI.Container();
    const bulbLayer = new PIXI.Container();

    // The northern lights, far snow, the sleigh and its glitter, middle snow, the tree standing in the snow bank,
    // near snow, then the lights (glow under the bulbs) and icicles on top.
    app.stage.addChild(auroraLayer, layers[0], sleighLayer, glitterLayer, layers[1], decor, drift, glintLayer, layers[2], glowLayer, wire, bulbLayer);

    // The tree with its lights and star and presents at its foot, at Santa's pixel size; placed on the bank by `standOnBank`.
    const tree = new PIXI.Sprite(treeTexture);
    const starGlow = new PIXI.Sprite(glowTexture);
    const treeLights = christmasPixelPositions(treeMap, 'x').map((spot, index) => {
        const light = new PIXI.Sprite(bulbTexture);
        const halo = new PIXI.Sprite(glowTexture);

        light.scale.set(0.5);
        halo.scale.set(0.5);
        light.position.set((spot.x + 1) * P, (spot.y + 1) * P);
        halo.position.set((spot.x + 1) * P - P * 1.5, (spot.y + 1) * P - P * 1.5);

        return { light, halo, color: TREE_LIGHT_COLORS[index % TREE_LIGHT_COLORS.length], index };
    });
    const treeGroup = new PIXI.Container();
    const presents = presentTextures.map((texture) => new PIXI.Sprite(texture));
    const treeWidth = (treeMap[0].length + 2) * P;
    const treeHeight = (treeMap.length + 2) * P;

    starGlow.tint = 0xffe066;
    starGlow.anchor.set(0.5);
    starGlow.scale.set(2.5);
    starGlow.position.set(treeWidth / 2, P * 4);
    treeGroup.addChild(starGlow, tree, ...treeLights.map((entry) => entry.halo), ...treeLights.map((entry) => entry.light));
    presents[0].position.set(-P * 6, treeHeight - P * 9);
    presents[1].position.set(treeWidth - P * 4, treeHeight - P * 9);
    presents[2].position.set(P * 2, treeHeight - P * 7);
    treeGroup.addChild(...presents);
    decor.addChild(treeGroup);

    const auroraColumns: { sprite: Sprite; band: number; x: number }[] = [];
    const glitter: { speck: IChristmasGlitter; sprite: Sprite }[] = [];
    let glitterDue = 0;

    // Santa's sleigh: the hotel's own picture of it, one facing each way, at the art's own pixel size, with a warm glow
    // behind it. Without the pictures (a failed load) the glitter still flies.
    const sleighTextures = await loadSleighTextures(PIXI);
    const sleigh = new PIXI.Container();
    const sleighGlow = new PIXI.Sprite(softGlowTexture(PIXI, textures));

    sleighGlow.anchor.set(0.5);
    sleighGlow.blendMode = 'add';
    const sleighPicture = new PIXI.Sprite(sleighTextures?.right[0] ?? PIXI.Texture.EMPTY);

    sleighPicture.anchor.set(0.5);
    sleighPicture.visible = !!sleighTextures;
    sleigh.addChild(sleighGlow, sleighPicture);
    sleighLayer.addChild(sleigh);
    sleigh.visible = false;

    let width = 0;
    let height = 0;
    let flakes: FlakeSprite[] = [];
    let bulbs: BulbSprites[] = [];
    let driftHeights: number[] = [];
    let glints: { column: number; phase: number; sprite: Sprite }[] = [];
    let lastDriftGrowth = -1;
    let lastDriftDraw = -Infinity;
    let elapsed = 0;

    const placeFlake = (entry: FlakeSprite) => {
        entry.sprite.position.set(Math.round(entry.flake.x), Math.round(entry.flake.y));
        entry.sprite.alpha = entry.flake.alpha;
    };

    const layout = () => {
        width = app.screen.width;
        height = app.screen.height;

        for (const entry of flakes) entry.sprite.destroy();

        flakes = [];

        const count = christmasFlakeCount(width, height, reducedMotion);

        for (let index = 0; index < count; index++) {
            const flake = createChristmasFlake(width, height, random, true);
            const sprite = new PIXI.Sprite(flakeTextures[flake.depth]);

            sprite.anchor.set(0.5);
            layers[flake.depth].addChild(sprite);

            const entry = { flake, sprite };

            placeFlake(entry);
            flakes.push(entry);
        }

        // The string of lights: a wire of whole pixels, icicles under it, bulbs on short caps.
        glowLayer.removeChildren().forEach((child) => {
            child.destroy();
        });
        bulbLayer.removeChildren().forEach((child) => {
            child.destroy();
        });
        bulbs = [];
        wire.clear();

        const garland = christmasGarland(width);

        for (const swag of garland.swags) {
            for (let x = snap(swag.fromX); x < swag.toX; x += P) {
                const t = (x - swag.fromX) / (swag.toX - swag.fromX);

                wire.rect(x, snap(swag.y + christmasSwagDrop(t, swag.sag)), P, P);
            }
        }

        wire.fill(WIRE_COLOR);

        for (const hook of garland.hooks) drawPixels(wire, ['oo', 'oo'], snap(hook.x) - P, snap(hook.y) - P);

        for (const icicle of christmasIcicles(garland, random)) {
            drawPixels(wire, christmasIciclePixels(icicle.length), icicle.x - P, icicle.y);
        }

        for (const bulb of garland.bulbs) {
            const x = snap(bulb.x);
            const y = snap(bulb.y);
            const glow = new PIXI.Sprite(glowTexture);
            const body = new PIXI.Sprite(bulbTexture);
            const cap = drawPixels(new PIXI.Graphics(), ['cc', 'cc'], x - P, y);
            const shine = drawPixels(new PIXI.Graphics(), ['w'], x - P, y + P * 3);

            glow.tint = bulb.color;
            glow.position.set(x - P * 4, y + P * 0.5 - P);
            body.position.set(x - P * 2, y + P * 2);
            glowLayer.addChild(glow);
            bulbLayer.addChild(cap, body, shine);
            bulbs.push({ body, glow, color: bulb.color, index: bulb.index });
        }

        driftHeights = christmasSnowBankHeights(Math.ceil(width / P), random);

        for (const glint of glints) glint.sprite.destroy();

        glints = christmasSnowGlints(driftHeights, random).map((glint) => {
            const sprite = new PIXI.Sprite(flakeTextures[1]);

            sprite.anchor.set(0.5);
            glintLayer.addChild(sprite);

            return { ...glint, sprite };
        });
        lastDriftGrowth = -1;
        lastDriftDraw = -Infinity;

        for (const column of auroraColumns) column.sprite.destroy();

        auroraColumns.length = 0;

        for (let band = 0; band < 2; band++) {
            for (let x = 0; x < width; x += AURORA_STEP) {
                const sprite = new PIXI.Sprite(auroraTexture);

                sprite.blendMode = 'add';
                sprite.x = x;
                auroraLayer.addChild(sprite);
                auroraColumns.push({ sprite, band, x });
            }
        }
    };

    /** Puts the tree on the bank, its foot a little sunk into the snow. */
    const standOnBank = (top: (column: number) => number) => {
        const treeX = snap(width - treeWidth - Math.min(90, width * 0.06));
        const groundAt = top(Math.round((treeX + treeWidth / 2) / P)) + P * 3;

        treeGroup.position.set(treeX, groundAt - treeHeight);
    };

    const updateAurora = () => {
        for (const column of auroraColumns) {
            const look = christmasAuroraColumn(column.x, width, height, reducedMotion ? 0 : elapsed, column.band);

            column.sprite.y = Math.round(look.bottom - look.length);
            column.sprite.height = Math.max(P, look.length);
            column.sprite.alpha = look.alpha * 0.85;
            column.sprite.tint = mixColor(AURORA_GREEN, AURORA_VIOLET, look.hue);
        }
    };

    const updateGlitter = (deltaSeconds: number, emitAt: { x: number; y: number; leftward: boolean } | null) => {
        if (emitAt) {
            glitterDue += deltaSeconds * GLITTER_PER_SECOND;

            while (glitterDue >= 1) {
                glitterDue -= 1;

                const speck = createChristmasGlitter(emitAt.x, emitAt.y, emitAt.leftward, random);
                const reused = glitter.length >= GLITTER_POOL ? glitter.shift() : undefined;
                const sprite = reused?.sprite ?? new PIXI.Sprite(flakeTextures[0]);

                if (!reused) glitterLayer.addChild(sprite);

                sprite.texture = random() < GLITTER_SPARKLE_SHARE ? flakeTextures[1] : flakeTextures[0];

                sprite.tint = speck.gold ? 0xffd75a : 0xffffff;
                glitter.push({ speck, sprite });
            }
        }

        for (let index = glitter.length - 1; index >= 0; index--) {
            const entry = glitter[index];

            if (!stepChristmasGlitter(entry.speck, deltaSeconds)) {
                entry.sprite.destroy();
                glitter.splice(index, 1);
                continue;
            }

            entry.sprite.position.set(Math.round(entry.speck.x), Math.round(entry.speck.y));
            // A speck flickers as it falls.
            entry.sprite.alpha = entry.speck.life * (0.6 + 0.4 * Math.sin(entry.speck.life * 40));
        }
    };

    const drawDrift = (growth: number) => {
        drift.clear();

        if (width <= 0 || height <= 0) return;

        const grown = driftHeights.map((value) => Math.max(2, Math.round(value * growth)));
        const top = (column: number) => height - (grown[column] ?? 0) * P;

        grown.forEach((_columnHeight, column) => {
            const x = column * P;
            const columnTop = top(column);
            // The outline runs along the crest and down every step to a lower neighbour.
            const edge = Math.max(top(column - 1), top(column + 1), columnTop);

            drift.rect(x, columnTop - P, P, edge - columnTop + P).fill(CHRISTMAS_PIXEL_COLORS.l);

            for (const run of christmasSnowColumn(grown, column)) {
                drift.rect(x, columnTop + run.from * P, P, (run.to - run.from) * P).fill(CHRISTMAS_PIXEL_COLORS[run.color]);
            }
        });

        for (const glint of glints) glint.sprite.position.set(glint.column * P + P / 2, top(glint.column) + P * 1.5);

        standOnBank(top);
    };

    const tick = () => {
        const deltaSeconds = Math.min(0.1, app.ticker.deltaMS / 1000);

        elapsed += deltaSeconds;

        if (app.screen.width !== width || app.screen.height !== height) layout();

        if (!reducedMotion) {
            for (const entry of flakes) {
                if (!stepChristmasFlake(entry.flake, deltaSeconds, elapsed, width, height)) {
                    const fresh = createChristmasFlake(width, height, random);

                    // Keep the flake's layer and picture: a new depth would need another container.
                    fresh.depth = entry.flake.depth;
                    entry.flake = fresh;
                }

                placeFlake(entry);
            }
        }

        for (const bulb of bulbs) {
            const brightness = christmasBulbBrightness(bulb.index, elapsed, reducedMotion);

            bulb.body.tint = christmasDimColor(bulb.color, brightness);
            bulb.glow.alpha = Math.max(0, brightness - 0.25) * 0.45;
        }

        updateAurora();

        for (const entry of treeLights) {
            const brightness = christmasBulbBrightness(entry.index + 7, elapsed * 1.3, reducedMotion);

            entry.light.tint = christmasDimColor(entry.color, brightness);
            entry.halo.tint = entry.color;
            entry.halo.alpha = Math.max(0, brightness - 0.3) * 0.6;
        }

        starGlow.alpha = reducedMotion ? 0.5 : 0.35 + 0.25 * Math.sin(elapsed * 2.2);

        // Glints twinkle on the snow bank: mostly off, now and then a short sparkle.
        for (const glint of glints) {
            glint.sprite.alpha = reducedMotion ? 0.5 : Math.max(0, Math.sin(elapsed * 1.7 + glint.phase) * 4 - 3);
        }

        const growth = christmasDriftGrowth(elapsed, 25, reducedMotion);

        if (growth !== lastDriftGrowth && elapsed - lastDriftDraw >= DRIFT_REDRAW_SECONDS) {
            drawDrift(growth);
            lastDriftGrowth = growth;
            lastDriftDraw = elapsed;
        }

        const flight = reducedMotion ? null : christmasSleigh(elapsed, width, height);

        sleigh.visible = !!flight?.visible;

        const back = flight?.leftward ? 1 : -1;
        const pictureWidth = sleighPicture.visible ? sleighPicture.width : 100;
        const pictureHeight = sleighPicture.visible ? sleighPicture.height : 100;

        if (flight?.visible) {
            // The reindeer run: a new frame of the sheet SLEIGH_FRAMES_PER_SECOND times a second.
            const frame = Math.floor(elapsed * SLEIGH_FRAMES_PER_SECOND) % SLEIGH_FRAMES;
            const texture = (flight.leftward ? sleighTextures?.left : sleighTextures?.right)?.[frame];

            if (texture && sleighPicture.texture !== texture) sleighPicture.texture = texture;

            sleigh.position.set(Math.round(flight.x), Math.round(flight.y));

            // A soft light behind the sleigh (the back of the picture; the reindeer run ahead of it); it breathes a little.
            sleighGlow.position.set(back * pictureWidth * 0.3, 0);
            sleighGlow.width = pictureWidth * 1.3;
            sleighGlow.height = pictureHeight * 1.4;
            sleighGlow.alpha = 0.75 + 0.25 * Math.sin(elapsed * 5);
        }

        // Glitter trails from the back of the sleigh, at the height of its runners.
        updateGlitter(
            deltaSeconds,
            flight?.visible ? { x: flight.x + back * (pictureWidth / 2 - 4), y: flight.y + pictureHeight * 0.4, leftward: flight.leftward } : null
        );
    };

    layout();
    tick();
    app.ticker.add(tick);

    // With reduced motion nothing moves: a few frames a second only keep up with a change of size.
    if (reducedMotion) app.ticker.maxFPS = 4;

    return {
        destroy: () => {
            app.ticker.remove(tick);
            app.destroy({ removeView: true }, { children: true });

            for (const texture of textures) texture.destroy(true);

            for (const texture of [...(sleighTextures?.left ?? []), ...(sleighTextures?.right ?? [])]) texture.destroy(false);

            for (const sheet of sleighTextures?.sheets ?? []) sheet.destroy(true);
        }
    };
};

/** A round light fading out from its middle, drawn once on a small canvas (smooth on purpose: it is light, not art). */
const softGlowTexture = (PIXI: Pixi, textures: Texture[]): Texture => {
    const size = 128;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = size;
    canvas.height = size;

    if (context) {
        const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);

        gradient.addColorStop(0, `rgba(${SLEIGH_GLOW_COLOR}, 0.42)`);
        gradient.addColorStop(0.45, `rgba(${SLEIGH_GLOW_COLOR}, 0.16)`);
        gradient.addColorStop(1, `rgba(${SLEIGH_GLOW_COLOR}, 0)`);
        context.fillStyle = gradient;
        context.fillRect(0, 0, size, size);
    }

    const texture = PIXI.Texture.from(canvas);

    textures.push(texture);

    return texture;
};

/** Loads one picture as a plain browser image (no Pixi asset loader, no worker), so it loads wherever the page's own images do. */
const loadImage = async (url: string): Promise<HTMLImageElement> => {
    const image = new Image();

    image.src = url;
    await image.decode();

    return image;
};

/**
 * Loads the sleigh's two sprite sheets (one per direction, SLEIGH_FRAMES running frames side by side) as nearest-neighbour
 * textures, or null when they cannot be loaded. `sheets` are the whole pictures, to destroy with the scene.
 */
const loadSleighTextures = async (PIXI: Pixi): Promise<{ left: Texture[]; right: Texture[]; sheets: Texture[] } | null> => {
    try {
        const images = await Promise.all([loadImage(sleighLeftUrl), loadImage(sleighRightUrl)]);
        const sheets = images.map((image) => PIXI.Texture.from(image));
        const [left, right] = sheets.map((sheet) => {
            const frameWidth = Math.floor(sheet.width / SLEIGH_FRAMES);

            sheet.source.scaleMode = 'nearest';

            return Array.from(
                { length: SLEIGH_FRAMES },
                (_, frame) => new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(frame * frameWidth, 0, frameWidth, sheet.height) })
            );
        });

        return { left, right, sheets };
    } catch (error) {
        OctaneLogger.warn('HotelChristmasScene', 'Santa sleigh pictures could not be loaded', error);

        return null;
    }
};
