import {
    GetConfigurationValue,
    LocalizeText
} from '../../../../api';
import { SNOWWAR_AIR_ASSETS } from '../../../../assets/images/snowstorm/air';

/** How the SnowWar arena is drawn: the game-canvas geometry, the floor, the official prop sprites and their asset urls, team colours and the camera. */

export const localizeWithFallback = (key: string, fallback: string) =>
{
    const text = LocalizeText(key);
    return text && text !== key ? text : fallback;
};

// RoomDesktop creates every AIR game session at RoomEngine scale 32 (normal
// rooms use 64). Keep the DOM layer at 2x for crisp pixel rendering, but author
// every world coordinate and sprite at the matching half-size underneath it.
export const AIR_GAME_CANVAS_SCALE = 32;
export const ZOOM = 2;
export const TILE_HALF_W = AIR_GAME_CANVAS_SCALE / (2 * ZOOM);
export const TILE_HALF_H = TILE_HALF_W / 2;

// Furni images come from getFurnitureFloorImage at geometry scale 64, i.e.
// authored for a 64px-wide tile (half-width 32). The SnowWar tile is only
// TILE_HALF_W*2 wide, so this scale makes one furni tile exactly cover one
// arena tile - a 2x2 grid furni then lines up with the 2x2 floor tiles instead
// of overhanging them.
export const SNOWWAR_FURNI_SCALE = TILE_HALF_W / 32;
// SnowWar's embedded game sprites are already authored for the 32px game
// canvas, unlike normal RoomEngine furniture and LARGE avatar renders (64px).
export const SNOWWAR_GAME_SPRITE_SCALE = 1 / ZOOM;

// Duckie's water tiles are an additive editor feature. The original
// block_basic/block_ice suffixes describe progressively taller one-tile
// obstacles, not wider floor footprints.
export const CUSTOM_FLOOR_SIZES: Record<string, { w: number; l: number }> = {
    block_water1: { w: 1, l: 1 },
    block_water2: { w: 2, l: 2 },
    block_water3: { w: 3, l: 3 },
};

// Draws one flat isometric floor tile (diamond) with its top vertex at (tsx,tsy).
export const drawFloorDiamond = (context: CanvasRenderingContext2D, tsx: number, tsy: number, kind: 'stone' | 'ice' | 'water'): void =>
{
    const midY = tsy + TILE_HALF_H;
    const bottomY = tsy + (TILE_HALF_H * 2);

    context.beginPath();
    context.moveTo(tsx, tsy);
    context.lineTo(tsx + TILE_HALF_W, midY);
    context.lineTo(tsx, bottomY);
    context.lineTo(tsx - TILE_HALF_W, midY);
    context.closePath();

    if (kind === 'water')
    {
        // Deep-to-light vertical gradient so the tile reads as water with depth.
        const gradient = context.createLinearGradient(tsx, tsy, tsx, bottomY);
        gradient.addColorStop(0, '#7cc3ec');
        gradient.addColorStop(1, '#2f7cb8');
        context.fillStyle = gradient;
    }
    else
    {
        context.fillStyle = kind === 'ice' ? '#bfe6f7' : '#c7cfd6';
    }
    context.fill();
    context.strokeStyle = kind === 'ice' ? '#7fbfe0' : kind === 'water' ? '#276fa8' : '#9aa5b0';
    context.lineWidth = 1;
    context.stroke();

    if (kind === 'ice')
    {
        // Glossy highlight: a bright facet in the upper-left of the tile.
        context.fillStyle = 'rgba(255, 255, 255, 0.55)';
        context.beginPath();
        context.moveTo(tsx, tsy + 2);
        context.lineTo(tsx - TILE_HALF_W * 0.55, tsy + TILE_HALF_H * 0.7);
        context.lineTo(tsx, tsy + TILE_HALF_H);
        context.lineTo(tsx + TILE_HALF_W * 0.3, tsy + TILE_HALF_H * 0.55);
        context.closePath();
        context.fill();
    }
    else if (kind === 'water')
    {
        // Two short wavy ripples across the middle, kept well inside the diamond.
        context.strokeStyle = 'rgba(226, 246, 255, 0.75)';
        context.lineWidth = 1;
        for (const dy of [-2.5, 2])
        {
            context.beginPath();
            context.moveTo(tsx - 6, midY + dy);
            context.quadraticCurveTo(tsx - 3, midY + dy - 1.4, tsx, midY + dy);
            context.quadraticCurveTo(tsx + 3, midY + dy + 1.4, tsx + 6, midY + dy);
            context.stroke();
        }
    }
};

export interface OfficialSnowWarSprite
{
    image: string;
    shadow?: string;
}

// Original hh_game_snowwar_room artwork. Comet itself resolves these classnames
// through RoomEngine; it never paints substitute trees or snowmen.
export const OFFICIAL_SNOWWAR_SPRITES: Record<string, OfficialSnowWarSprite> = {
    sw_tree1: { image: 'sw_tree1.png', shadow: 'sw_tree1_shadow.png' },
    sw_tree2: { image: 'sw_tree2.png', shadow: 'sw_tree2_shadow.png' },
    sw_tree3: { image: 'sw_tree3.png', shadow: 'sw_tree3_shadow.png' },
    sw_tree4: { image: 'sw_tree4.png', shadow: 'sw_tree4_shadow.png' },
    obst_snowman: { image: 'obst_snowman.png' },
    obst_duck: { image: 'obst_duck.png' },
    block_basic: { image: 'block_basic.png' },
    block_basic2: { image: 'block_basic2.png' },
    block_basic3: { image: 'block_basic3.png' },
    block_ice: { image: 'block_ice.png' },
    block_ice2: { image: 'block_ice2.png' },
    block_small: { image: 'block_small.png' },
    // The a/b arch variants are distinct official pieces (different collision
    // heights server-side), not rotations of one classname.
    block_arch1: { image: 'block_arch1.png' },
    block_arch2: { image: 'block_arch2.png' },
    block_arch3: { image: 'block_arch3.png' },
    block_arch1b: { image: 'block_arch1b.png' },
    block_arch2b: { image: 'block_arch2b.png' },
    block_arch3b: { image: 'block_arch3b.png' },
};

export const getArenaPropAssetUrl = (fileName: string): string =>
{
    const imageLibraryUrl = GetConfigurationValue<string>('image.library.url', '');
    const baseUrl = imageLibraryUrl && !imageLibraryUrl.endsWith('/') ? `${imageLibraryUrl}/` : imageLibraryUrl;
    return `${baseUrl}snowstorm_client/arena_props/${fileName}?v=official-2`;
};

export const getOfficialSnowWarAssetUrl = (fileName: string): string =>
{
    const imageLibraryUrl = GetConfigurationValue<string>('image.library.url', '');
    const baseUrl = imageLibraryUrl && !imageLibraryUrl.endsWith('/') ? `${imageLibraryUrl}/` : imageLibraryUrl;
    return `${baseUrl}snowstorm_client/official/${fileName}?v=air-room-2`;
};

// HUD bitmaps are bundled (AIR habbo-games-com); the image library copy is
// only a fallback for a name that is not bundled.
export const getHudAssetUrl = (name: string): string => SNOWWAR_AIR_ASSETS[name] ?? getOfficialSnowWarAssetUrl(`${ name }.png`);

export const getOfficialSnowWarSprite = (name: string, rotation: number): OfficialSnowWarSprite | null =>
{
    if (name === 'sw_fence' || name === 'sw_fence2')
    {
        const alternate = (rotation === 2 || rotation === 6) !== (name === 'sw_fence2');
        return { image: alternate ? 'sw_fence_dir2.png' : 'sw_fence_dir4.png' };
    }
    return OFFICIAL_SNOWWAR_SPRITES[name] ?? null;
};

export const loadSnowWarImage = (url: string): Promise<HTMLImageElement> => new Promise((resolve, reject) =>
{
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to load SnowStorm asset: ${url}`));
    image.src = url;
});

// Draws Duckie's additive water tiles and a neutral fallback for newer editor
// pieces that do not exist in the archived original asset library.
export const drawCustomProp = (context: CanvasRenderingContext2D, name: string, sx: number, sy: number, _rotation = 0): void =>
{
    const centerY = sy + TILE_HALF_H;

    const size = CUSTOM_FLOOR_SIZES[name];
    if (size)
    {
        const kind = name.includes('ice') ? 'ice' : name.includes('water') ? 'water' : 'stone';
        for (let dx = 0; dx < size.w; dx++)
        {
            for (let dy = 0; dy < size.l; dy++)
            {
                const tsx = sx + ((dx - dy) * TILE_HALF_W);
                const tsy = sy + ((dx + dy) * TILE_HALF_H);
                drawFloorDiamond(context, tsx, tsy, kind);
            }
        }
        return;
    }

    // Any other block / fence / obstacle: raised cube.
    const height = name.includes('3') ? 26 : name.includes('2') ? 18 : 10;
    const isIce = name.includes('ice');
    context.beginPath();
    context.moveTo(sx, centerY - height - TILE_HALF_H);
    context.lineTo(sx + TILE_HALF_W, centerY - height);
    context.lineTo(sx + TILE_HALF_W, centerY);
    context.lineTo(sx, centerY + TILE_HALF_H);
    context.lineTo(sx - TILE_HALF_W, centerY);
    context.lineTo(sx - TILE_HALF_W, centerY - height);
    context.closePath();
    context.fillStyle = isIce ? '#bfe3f5' : '#cfd6dd';
    context.fill();
    context.strokeStyle = isIce ? '#8fc3de' : '#9aa5b0';
    context.stroke();
};

export const isFlatFloorProp = (name: string) => !!CUSTOM_FLOOR_SIZES[name];

// v26 sprites use a ~30px isometric tile; the arena's authored tile is 24px.
export const OFFICIAL_SNOWWAR_SPRITE_SCALE = (TILE_HALF_W * 2) / 30;
export const PROP_BOX_W = 64;
export const PROP_BOX_H = 112;
export const PROP_ANCHOR_Y = 100;

export const TEAM_COLORS = ['#e64545', '#4577e6', '#3fb550', '#e6c245'];

// How long (ms) an avatar holds the SnowWarThrow arm-out pose after throwing.
export const SNOWWAR_THROW_POSE_MS = 450;
// Official AIR snowball height rendering: the simulated z (world units) maps
// linearly to screen pixels exactly like room-engine z — roomZ = worldZ / 1600
// (Tile.TILE_HALFWIDTH), drawn at 16px per z unit on the 32px game canvas.
// That is worldZ / 100 screen px here. No per-trajectory baselines or caps: a
// resting ball sits at z=3000 (hand height), quick throws fly flat there and
// lobs follow the full parabola. The splash shares the mapping so flight and
// impact never drift apart.
export const SNOWWAR_WORLD_Z_TO_PX = (TILE_HALF_W * ZOOM) / 1600;
export const snowballRise = (height: number): number => height * SNOWWAR_WORLD_Z_TO_PX;

// Design base: the arena is authored for a 1920x1080 stage. Larger screens
// centre this stage; smaller screens cap the viewport to the screen and follow
// the player.
export const DESIGN_W = 1920;
export const DESIGN_H = 1080;

// The official room-ad backdrops (Arctic Island, Dragon Top, Fight Night) are
// fitted from SNOWWAR_OFFICIAL_BACKDROPS (api/snowwar/SnowWarBackdrops.ts): each
// is drawn at the size whose painted tiles are 32px and pinned to its own tile
// anchor. Their painted fields are off-centre in the artwork, so the stage is
// built around the artwork instead of centring a 1920x1080 stage on the floor -
// that left empty strips at the edges.

// Camera dead zone: the avatar roams the central (1 - 2*DEADZONE) of the
// viewport with the camera held still; only when it pushes into the outer
// DEADZONE band near an edge does the camera ease back to re-centre it. This
// keeps the background static most of the time (no per-step scroll, so jitter
// stays invisible) and only follows when the avatar is about to leave the view.
export const CAMERA_DEADZONE = 0.2;
export const CAMERA_EASE = 0.15;

/** The arena clock, m:ss. */
export const formatSnowWarClock = (totalSeconds: number): string =>
{
    const minutes = Math.floor(Math.max(0, totalSeconds) / 60);
    const seconds = Math.max(0, totalSeconds) % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};
