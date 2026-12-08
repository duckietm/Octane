import { IFurnitureData } from '@octane/renderer';
import { CSSProperties, Dispatch, FC, SetStateAction } from 'react';
import { getLoopFrame, getPingPongFrame } from '../../../../api';
import { getPveEnemiesText, getPveHealthPercent, getPveHealthTone, getPveWaveText, INITIAL_SNOWBALL_COUNT, SNOWWAR_STATE_CREATING, SnowWarAvatarState, SnowWarSnowmanState } from '../../../../api/snowwar';
import { LayoutAvatarImageView, LayoutFurniImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { Checkbox } from '../../../../common/Checkbox';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { Hint } from '../../../../common/Tooltip';
import { EDITOR_PALETTE, EditItem } from './SnowWarArenaEditor';
import { getHudAssetUrl, localizeWithFallback } from './SnowWarArenaScene';
import { SnowWarStrokeText } from './SnowWarStrokeText';

/** The editor's top bar: the clock, the arena name, publish and exit. */
export const SnowWarEditorHud: FC<{ clock: string; arenaName: string; onArenaNameChange: (name: string) => void; onPublish: () => void; onExit: () => void }> = ({ clock, arenaName, onArenaNameChange, onPublish, onExit }) => (
    <NativeTextTree>
            <div className="snowwar-hud snowwar-hud--editor">
                <div className="snowwar-hud__clock">{clock}</div>
                <div className="snowwar-hud__actions">
                    <input
                        type="text"
                        className="snowwar-hud__arena-name"
                        value={arenaName}
                        maxLength={64}
                        aria-label={localizeWithFallback('snowwar.editor.name', 'Arena name')}
                        onChange={event => onArenaNameChange(event.target.value)}
                    />
                    <BaseButton type="button" className="snowwar-button" onClick={onPublish}>
                        {localizeWithFallback('snowwar.editor.publish', 'Publish arena')}
                    </BaseButton>
                    <BaseButton type="button" className="snowwar-button snowwar-button--danger" onClick={onExit}>
                        {localizeWithFallback('snowwar.editor.exit', 'Exit editor')}
                    </BaseButton>
                </div>
            </div>
    </NativeTextTree>
);

export interface SnowWarOfficialHudProps
{
    frameNow: number;
    phase: string;
    clock: string;
    ownAvatar: SnowWarAvatarState | null;
    healthFrame: number;
    scoreFlash: { plus: boolean; at: number } | null;
    scoreFlashFrame: number;
    blueScore: number;
    redScore: number;
    canEditRoom: boolean;
    /** Cooperative "Snowman defence" mode: the snowman and how the match stands. */
    snowman?: SnowWarSnowmanState | null;
    onExit: () => void;
    onCreateSnowball: () => void;
    onStartEditing: () => void;
}

/** AIR's game HUD: exit, the snowball inventory, energy and personal score, the team scores and the timer. */
export const SnowWarOfficialHud: FC<SnowWarOfficialHudProps> = ({ frameNow, phase, clock, ownAvatar, healthFrame, scoreFlash, scoreFlashFrame, blueScore, redScore, canEditRoom, snowman = null, onExit, onCreateSnowball, onStartEditing }) => (
    <NativeTextTree>
            <div className="snowwar-official-hud">
                {/* AIR snowwar_exit: the ui_exit_up / ui_exit_down bitmap button, no caption. */}
                <Hint content={localizeWithFallback('snowwar.exit.title', 'Leave game?')}>
                    <BaseButton
                        aria-label={localizeWithFallback('snowwar.exit.title', 'Leave game?')}
                        className="snowwar-official-hud__quit"
                        style={{ '--exit-up': `url(${getHudAssetUrl('ui_exit_up')})`, '--exit-down': `url(${getHudAssetUrl('ui_exit_down')})` } as CSSProperties}
                        type="button"
                        onClick={onExit}
                    />
                </Hint>

                {ownAvatar && (
                    <>
                        <div
                            className="snowwar-official-hud__ammo"
                            title={localizeWithFallback('snowwar.hud.snowballs', 'Snowball inventory')}
                        >
                            <img
                                alt=""
                                className="snowwar-official-hud__ammo-bg"
                                draggable={false}
                                src={getHudAssetUrl('ui_ball_indicator_bg')}
                            />
                            {Array.from({ length: INITIAL_SNOWBALL_COUNT }, (_, index) => (
                                <img
                                    key={index}
                                    alt=""
                                    className="snowwar-official-hud__ammo-ball"
                                    draggable={false}
                                    src={getHudAssetUrl('ui_ball')}
                                    style={{ top: 10 + (index * 37), visibility: index < ownAvatar.snowballCount ? 'visible' : 'hidden' }}
                                />
                            ))}
                            {/* AIR SnowWarUI: ui_no_balls_ flashes while empty, load_ spins while making a ball. */}
                            {(ownAvatar.snowballCount === 0) && (ownAvatar.activityState !== SNOWWAR_STATE_CREATING) && (
                                <img
                                    alt=""
                                    className="snowwar-official-hud__ammo-empty"
                                    draggable={false}
                                    src={getHudAssetUrl(`ui_no_balls_${getPingPongFrame(frameNow, 4, 75)}`)}
                                />
                            )}
                            {(ownAvatar.activityState === SNOWWAR_STATE_CREATING) && (
                                <img
                                    alt=""
                                    className="snowwar-official-hud__ammo-loading"
                                    draggable={false}
                                    src={getHudAssetUrl(`load_${getLoopFrame(frameNow, 8)}`)}
                                />
                            )}
                            <Hint content={localizeWithFallback('snowwar.make_snowball', 'Scoop up a snowball')}><BaseButton aria-label={localizeWithFallback('snowwar.make_snowball', 'Scoop up a snowball')}
                                type="button"
                                className="snowwar-official-hud__make-ball"
                                disabled={phase !== 'playing' || ownAvatar.snowballCount >= INITIAL_SNOWBALL_COUNT}
                                onClick={onCreateSnowball}
                            /></Hint>
                        </div>

                        <div
                            className="snowwar-official-hud__personal"
                            title={localizeWithFallback('snowwar.hud.health', 'Energy and personal score')}
                        >
                            <img
                                alt=""
                                className="snowwar-official-hud__personal-bg"
                                draggable={false}
                                src={getHudAssetUrl('ui_me_bg')}
                            />
                            <img
                                alt=""
                                className="snowwar-official-hud__health"
                                draggable={false}
                                src={getHudAssetUrl(`ui_me_health_${healthFrame}`)}
                            />
                            <div className="snowwar-official-hud__head">
                                <LayoutAvatarImageView
                                    compactHead
                                    compactHeadPadding={0}
                                    compactHeadSize={52}
                                    direction={2}
                                    figure={ownAvatar.figure}
                                    gender={ownAvatar.gender}
                                    headOnly
                                />
                            </div>
                            {(scoreFlashFrame > 0) && (
                                <img
                                    alt=""
                                    className="snowwar-official-hud__score-flash"
                                    draggable={false}
                                    src={getHudAssetUrl(`${scoreFlash.plus ? 'ui_me_plus_' : 'ui_me_minus_'}${scoreFlashFrame}`)}
                                />
                            )}
                            <div className="snowwar-official-hud__personal-score">{ownAvatar.score}</div>
                        </div>
                    </>
                )}

                <div className={`snowwar-official-hud__scores${snowman ? ' snowwar-official-hud__scores--cooperative' : ''}`}>
                    <img
                        alt=""
                        className="snowwar-official-hud__scores-bg"
                        draggable={false}
                        src={getHudAssetUrl('ui_timer_and_points')}
                    />
                    {/* AIR snowwar_team_scores / snowwar_timer: white over UbuntuThick strokes. */}
                    {/* Cooperative mode has one team of players: no team scores, only the clock. */}
                    {!snowman && <div className="snowwar-official-hud__score snowwar-official-hud__score--blue"><SnowWarStrokeText stroke="#1077ac" text={blueScore} /></div>}
                    {!snowman && <div className="snowwar-official-hud__score snowwar-official-hud__score--red"><SnowWarStrokeText stroke="#fd6859" text={redScore} /></div>}
                    <div className="snowwar-official-hud__timer"><SnowWarStrokeText stroke="#1077ac" text={clock} /></div>
                    <div className="snowwar-official-hud__time-label">{localizeWithFallback('snowwar.hud.time_left', 'Time left')}</div>
                </div>

                {/* Cooperative mode: wave, enemies left and the snowman's health (AIR snowwar_pve_status, 170x60). */}
                {snowman && (
                    <div className="snowwar-official-hud__pve">
                        <div className="snowwar-official-hud__pve-wave">
                            {getPveWaveText(localizeWithFallback('snowwar.pve.wave', 'Wave %current%/%total%'), snowman.wave, snowman.totalWaves)}
                        </div>
                        <div className="snowwar-official-hud__pve-enemies">
                            {getPveEnemiesText(localizeWithFallback('snowwar.pve.enemies', 'Enemies left: %count%'), snowman.enemiesRemaining)}
                        </div>
                        <div className="snowwar-official-hud__pve-health">
                            <span>{localizeWithFallback('snowwar.pve.snowman', 'Snowman')}</span>
                            <div className="snowwar-official-hud__pve-bar">
                                <div
                                    className={`snowwar-official-hud__pve-bar-fill snowwar-official-hud__pve-bar-fill--${getPveHealthTone(getPveHealthPercent(snowman))}`}
                                    style={{ width: `${getPveHealthPercent(snowman)}%` }}
                                />
                            </div>
                            <span>{snowman.hitPoints}/{snowman.maxHitPoints}</span>
                        </div>
                    </div>
                )}

                {canEditRoom && (
                    <BaseButton type="button" className="snowwar-button snowwar-official-hud__edit" onClick={onStartEditing}>
                        {localizeWithFallback('snowwar.editor.build_custom', 'Build Custom Arena')}
                    </BaseButton>
                )}
            </div>
    </NativeTextTree>
);

export interface SnowWarArenaEditorPanelProps
{
    paletteSel: string | null;
    walkableTileCount: number;
    furniSearch: string;
    furniMatches: IFurnitureData[];
    placingFurni: IFurnitureData | null;
    selectedItem: EditItem | null;
    selectedFurni: IFurnitureData | null;
    selectedStateCount: number | undefined;
    selectedStateMax: number;
    backdropItem: EditItem | null;
    onPaletteSelect: Dispatch<SetStateAction<string | null>>;
    onSelectIndex: (index: number) => void;
    onResetHover: () => void;
    onClearAll: () => void;
    onOpenFloorplan: () => void;
    onFurniSearch: (search: string) => void;
    onRotate: () => void;
    onDelete: () => void;
    onCycleState: (delta: number) => void;
    onBackdropUrl: (url: string) => void;
    onBackdropOffsetZ: (offsetZ: number) => void;
}

/** The arena workshop panel: modes, the floor plan, the prop palette, hotel furni search, the selected piece and the backdrop. */
export const SnowWarArenaEditorPanel: FC<SnowWarArenaEditorPanelProps> = ({
    paletteSel,
    walkableTileCount,
    furniSearch,
    furniMatches,
    placingFurni,
    selectedItem,
    selectedFurni,
    selectedStateCount,
    selectedStateMax,
    backdropItem,
    onPaletteSelect,
    onSelectIndex,
    onResetHover,
    onClearAll,
    onOpenFloorplan,
    onFurniSearch,
    onRotate,
    onDelete,
    onCycleState,
    onBackdropUrl,
    onBackdropOffsetZ
}) => (
    <NativeTextTree>
            <div className="snowwar-editor">
                <div className="snowwar-editor__title">
                    <span className="snowwar-editor__title-ball" />
                    {localizeWithFallback('snowwar.editor.title', 'SnowStorm Arena Workshop')}
                </div>
                <div className="snowwar-editor__hint">
                    {localizeWithFallback('snowwar.editor.hint', 'Pick a piece, floor tile, or hotel furni and build directly on the arena. Select / Move and Edit let you refine placed pieces; Walk tests the finished routes.')}
                </div>
                <div className="snowwar-editor__shortcuts">
                    <span><kbd>Ctrl / ⌘</kbd> {localizeWithFallback('octane.game_center.drag', '+ drag')} <b>{localizeWithFallback('octane.game_center.paint_line', 'Paint line')}</b></span>
                    <span><kbd>Shift</kbd> {localizeWithFallback('octane.game_center.drag', '+ drag')} <b>{localizeWithFallback('octane.game_center.fill_area', 'Fill area')}</b></span>
                </div>
                {/* Function controls (modes + tools), grouped and separated
                    from the furni palette below - these are actions, not furni. */}
                <div className="snowwar-editor__tools snowwar-editor__tools--modes">
                    <BaseButton
                        type="button"
                        className={'snowwar-editor__chip' + (paletteSel === null ? ' snowwar-editor__chip--active' : '')}
                        onClick={() => onPaletteSelect(null)}
                    >
                        {localizeWithFallback('snowwar.editor.select', 'Select / Move')}
                    </BaseButton>
                    <BaseButton
                        type="button"
                        className={'snowwar-editor__chip' + (paletteSel === 'edit' ? ' snowwar-editor__chip--active' : '')}
                        onClick={() => onPaletteSelect('edit')}
                    >
                        {localizeWithFallback('snowwar.editor.edit', 'Edit')}
                    </BaseButton>
                    <BaseButton
                        type="button"
                        className={'snowwar-editor__chip' + (paletteSel === 'walk' ? ' snowwar-editor__chip--active' : '')}
                        onClick={() => { onPaletteSelect('walk'); onSelectIndex(-1); }}
                    >
                        {localizeWithFallback('snowwar.editor.walk', 'Walk')}
                    </BaseButton>
                    <BaseButton type="button" className="snowwar-button snowwar-button--danger" onClick={onClearAll}>
                        {localizeWithFallback('snowwar.editor.clear', 'Clear all furni')}
                    </BaseButton>
                </div>
                <div className="snowwar-editor__floor-plan">
                    <div className="snowwar-editor__floor-plan-heading">
                        <strong>{localizeWithFallback('snowwar.editor.floor_plan', 'Floor plan')}</strong>
                        <span>{walkableTileCount} {localizeWithFallback('snowwar.editor.walkable_tiles', 'walkable tiles')}</span>
                    </div>
                    <div className="snowwar-editor__hint">
                        {localizeWithFallback('snowwar.editor.floor_plan_hint', 'Open the full floor plan editor to shape the playable snowfield with its canvas, height tools, selection, undo and redo.')}
                    </div>
                    <div className="snowwar-editor__tools">
                        <BaseButton type="button" className="snowwar-button" onClick={onOpenFloorplan}>
                            {localizeWithFallback('snowwar.editor.floor_open', 'Edit floor plan')}
                        </BaseButton>
                    </div>
                </div>
                {EDITOR_PALETTE.length > 0 && (
                    <div className="snowwar-editor__palette">
                        {EDITOR_PALETTE.map(name => (
                            <BaseButton
                                key={name}
                                type="button"
                                className={'snowwar-editor__chip' + (paletteSel === name ? ' snowwar-editor__chip--active' : '')}
                                onClick={() => { onPaletteSelect(prev => prev === name ? null : name); onSelectIndex(-1); onResetHover(); }}
                            >
                                {name.replace('block_', '').replace('obst_', '').replace('sw_', '')}
                            </BaseButton>
                        ))}
                    </div>
                )}
                <input
                    type="text"
                    className="snowwar-editor__search"
                    value={furniSearch}
                    placeholder={localizeWithFallback('snowwar.editor.furni_search', 'Search furniture to place...')}
                    onChange={event => onFurniSearch(event.target.value)}
                />
                {furniMatches.length > 0 && (
                    <div className="snowwar-editor__palette snowwar-editor__palette--furni">
                        {furniMatches.map(furni => (
                            <Hint key={furni.id} content={furni.className}><BaseButton
                                type="button"
                                className={'snowwar-editor__chip' + (paletteSel === furni.className ? ' snowwar-editor__chip--active' : '')}
                                onClick={() => { onPaletteSelect(prev => prev === furni.className ? null : furni.className); onSelectIndex(-1); onResetHover(); }}
                            >
                                {(furni.name && furni.name.trim()) || furni.className}
                            </BaseButton></Hint>
                        ))}
                    </div>
                )}
                {placingFurni && (
                    <div className="snowwar-editor__preview">
                        <span className="snowwar-editor__preview-label">{localizeWithFallback('snowwar.editor.placing', 'Placing')}:</span>
                        <LayoutFurniImageView direction={2} productClassId={placingFurni.id} productType="s" style={{ transform: 'scale(0.5)' }} />
                        <span>{(placingFurni.name && placingFurni.name.trim()) || paletteSel}</span>
                    </div>
                )}
                {selectedItem && (
                    <div className="snowwar-editor__selected">
                        <div className="snowwar-editor__preview">
                            {selectedFurni
                                ? <LayoutFurniImageView direction={selectedItem.rotation} productClassId={selectedFurni.id} productType="s" state={selectedItem.state ?? 0} style={{ transform: 'scale(0.5)' }} />
                                : <div className="snowwar-furni__fallback" />}
                            <span>{(selectedFurni?.name && selectedFurni.name.trim()) || selectedItem.name}</span>
                        </div>
                        <div className="snowwar-editor__tools">
                            <BaseButton type="button" className="snowwar-button" onClick={onRotate}>
                                {localizeWithFallback('snowwar.editor.rotate', 'Rotate')}
                            </BaseButton>
                            <BaseButton type="button" className="snowwar-button snowwar-button--danger" onClick={onDelete}>
                                {localizeWithFallback('snowwar.editor.delete', 'Delete')}
                            </BaseButton>
                        </div>
                        {!selectedItem.imageUrl && selectedStateMax > 0 && (
                            <div className="snowwar-editor__state">
                                <span>{localizeWithFallback('snowwar.editor.state', 'State')}</span>
                                <BaseButton
                                    type="button"
                                    className="snowwar-button snowwar-button--icon"
                                    disabled={(selectedItem.state ?? 0) <= 0}
                                    onClick={() => onCycleState(-1)}>
                                    &#8722;
                                </BaseButton>
                                <span className="snowwar-editor__state-value">
                                    {(selectedItem.state ?? 0)}{selectedStateCount ? ` / ${selectedStateMax}` : ''}
                                </span>
                                <BaseButton
                                    type="button"
                                    className="snowwar-button snowwar-button--icon"
                                    disabled={(selectedItem.state ?? 0) >= selectedStateMax}
                                    onClick={() => onCycleState(1)}>
                                    +
                                </BaseButton>
                            </div>
                        )}
                    </div>
                )}

                <div className="snowwar-editor__selected">
                    <div className="snowwar-editor__field snowwar-editor__field--stack">
                        <span>{localizeWithFallback('snowwar.editor.bg', 'Arena background (ads_bg)')}</span>
                        <input
                            type="text"
                            className="snowwar-editor__search"
                            value={backdropItem?.imageUrl ?? ''}
                            placeholder={localizeWithFallback('snowwar.editor.bg_url', 'Full-screen background image URL...')}
                            onChange={event => onBackdropUrl(event.target.value)}
                        />
                    </div>
                    {backdropItem && (
                        <label className="snowwar-editor__field">
                            {localizeWithFallback('snowwar.editor.overlay', 'Overlay floor tiles (hide tiles behind image)')}
                            <Checkbox checked={(backdropItem.offsetZ ?? 0) > 0} onCheckedChange={(nextChecked) => onBackdropOffsetZ(nextChecked ? 1 : 0)} />
                        </label>
                    )}
                </div>
            </div>
    </NativeTextTree>
);
