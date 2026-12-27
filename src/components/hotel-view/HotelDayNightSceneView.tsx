import { type CSSProperties, type FC, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CreateLinkEvent, GetConfigurationValue, localizeWithFallback } from '../../api';
import { DAY_NIGHT_FIREFLIES, DAY_NIGHT_STARS, getDayNightAmbience } from '../../api/hotel-view/DayNightAmbience';
import { DAY_NIGHT_GHOST_SHEET, getDayNightGhostCell, pickDayNightGhost } from '../../api/hotel-view/DayNightGhost';
import {
    DAY_NIGHT_ROOMS,
    type DayNightFit,
    type DayNightLayer,
    type DayNightRoomId,
    getDayNightAssetUrl,
    getDayNightDetailScale,
    getDayNightFit,
    getDayNightRoomTarget,
    getDayNightSceneOfSlot,
    getDayNightSlot,
    getDayNightTapAreas,
    getMsUntilNextDayNightSlot
} from '../../api/hotel-view/DayNightScene';
import { BaseButton } from '../../common';

const ROOM_NAMES: Record<DayNightRoomId, () => string> = {
    rooftop: () => localizeWithFallback('octane.hotel_view.daynight.room.rooftop', 'Rooftop'),
    rooftopPool: () => localizeWithFallback('octane.hotel_view.daynight.room.rooftop_pool', 'Rooftop pool'),
    pool: () => localizeWithFallback('octane.hotel_view.daynight.room.pool', 'Pool'),
    picnic: () => localizeWithFallback('octane.hotel_view.daynight.room.picnic', 'Picnic area'),
    peaceful: () => localizeWithFallback('octane.hotel_view.daynight.room.peaceful', 'Peaceful park'),
    infobus: () => localizeWithFallback('octane.hotel_view.daynight.room.infobus', 'Infobus'),
    lobby: () => localizeWithFallback('octane.hotel_view.daynight.room.lobby', 'Lobby')
};

const boxStyle = (box: { x: number; y: number; width: number; height: number }): CSSProperties => ({
    left: box.x,
    top: box.y,
    width: box.width,
    height: box.height
});

const layerStyle = (layer: DayNightLayer): CSSProperties => ({
    ...boxStyle(layer),
    mixBlendMode: layer.blend === 'normal' ? undefined : layer.blend,
    opacity: layer.opacity === 1 ? undefined : layer.opacity,
    filter: layer.brightness === 1 ? undefined : `brightness(${layer.brightness})`
});

/** The half hour of the day it is now; re-read when the next one starts, so the light changes while the view is open. */
const useDayNightSlot = (fixedTime?: Date): number => {
    const [slot, setSlot] = useState(() => getDayNightSlot(fixedTime ?? new Date()));

    useEffect(() => {
        if (fixedTime) {
            setSlot(getDayNightSlot(fixedTime));

            return;
        }

        let timeout = 0;

        const schedule = () => {
            // A second late on purpose: the clock is then surely in the new half hour.
            timeout = window.setTimeout(() => {
                setSlot(getDayNightSlot(new Date()));
                schedule();
            }, getMsUntilNextDayNightSlot(new Date()) + 1000);
        };

        setSlot(getDayNightSlot(new Date()));
        schedule();

        return () => window.clearTimeout(timeout);
    }, [fixedTime]);

    return slot;
};

/** How the scene fits its own box, kept up to date while the box changes size (a phone turning); null until measured. */
const useDayNightFit = (enabled: boolean) => {
    const boxRef = useRef<HTMLDivElement>(null);
    const [fit, setFit] = useState<DayNightFit | null>(null);

    useLayoutEffect(() => {
        const box = boxRef.current;

        if (!enabled || !box) return;

        const measure = () => setFit(getDayNightFit(box.clientWidth, box.clientHeight));

        measure();

        if (typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(measure);

        observer.observe(box);

        return () => observer.disconnect();
    }, [enabled]);

    return { boxRef, fit: enabled ? fit : null };
};

/** One group of stars as a single element: every star is a shadow of it, so a sky of stars costs three elements. */
const STAR_SHADOWS = [0, 1, 2].map((group) =>
    DAY_NIGHT_STARS.filter((star) => star.group === group)
        .map((star) => `${star.x}px ${star.y}px #fff`)
        .join(', ')
);

/** How long the old time of day takes to fade into the new one; the CSS animation runs as long. */
const SCENE_FADE_MS = 1600;

/** The half hour shown before the current one, for as long as it fades out over it; null when nothing fades. */
const useLeavingSlot = (slot: number): number | null => {
    const [leaving, setLeaving] = useState<number | null>(null);
    const shownRef = useRef(slot);

    useEffect(() => {
        const previous = shownRef.current;

        shownRef.current = slot;

        // Half hours that look the same (the whole afternoon) change nothing on screen.
        if (previous === slot || getDayNightSceneOfSlot(previous) === getDayNightSceneOfSlot(slot)) return;

        setLeaving(previous);

        const timeout = window.setTimeout(() => setLeaving(null), SCENE_FADE_MS);

        return () => window.clearTimeout(timeout);
    }, [slot]);

    return leaving === slot ? null : leaving;
};

interface HotelDayNightSceneViewProps {
    /**
     * Draws the scene as a picture scaled into its box, the whole hotel in view (the phone's hotel view). The rooms
     * are small there, so each gets a finger-sized tap area of its own over the picture.
     */
    fitted?: boolean;
    /** Draws this half hour of the day (0 - 47) instead of following the clock: the time of day a player picked. */
    slot?: number;
    /** Draws the scene of this moment instead of following the clock (tests, previews). */
    time?: Date;
}

/**
 * The hotel in the light of the time of day, with its animated rooms: the second look of the hotel view
 * (`hotelview.daynight.enabled`). A room opens the room set for it in `hotelview.daynight.rooms`.
 */
export const HotelDayNightSceneView: FC<HotelDayNightSceneViewProps> = ({ fitted = false, slot: pickedSlot, time }) => {
    const { boxRef, fit } = useDayNightFit(fitted);
    const clockSlot = useDayNightSlot(time);
    const slot = pickedSlot ?? clockSlot;
    const leavingSlot = useLeavingSlot(slot);
    const scene = getDayNightSceneOfSlot(slot);
    const baseUrl = GetConfigurationValue<string>('hotelview.daynight.assets.url') ?? '';
    const rooms = GetConfigurationValue<unknown>('hotelview.daynight.rooms');
    const effects = GetConfigurationValue<boolean>('hotelview.daynight.effects.enabled') !== false;
    const url = (image: string) => getDayNightAssetUrl(baseUrl, image);
    // The night's ghost: a random one from the sheet, a different one each pass.
    const [ghost, setGhost] = useState(() => pickDayNightGhost(Math.random));
    const ghostCell = getDayNightGhostCell(ghost);

    const renderLayers = (kind: string, layers: DayNightLayer[]) =>
        layers.map((layer, index) => (
            <img
                // biome-ignore lint/suspicious/noArrayIndexKey: a scene lays the same picture down several times; a layer is its place in the stack.
                key={`${kind}-${index}-${layer.image}`}
                className={`octane-daynight-layer is-${kind}`}
                src={url(layer.image)}
                style={layerStyle(layer)}
                alt=""
                draggable={false}
            />
        ));

    // Everything a half hour shows. The current one carries the room buttons; one that fades out is only a picture.
    const renderStack = (stackSlot: number, isLeaving: boolean) => {
        const stackScene = getDayNightSceneOfSlot(stackSlot);
        const ambience = effects ? getDayNightAmbience(stackSlot) : null;

        return (
            <div key={stackSlot} className={`octane-daynight-stack${isLeaving ? ' is-leaving' : ''}`} aria-hidden={isLeaving ? 'true' : undefined}>
                {renderLayers('behind', stackScene.behind)}
                {ambience && ambience.stars > 0 && (
                    <div className="octane-daynight-stars" style={{ opacity: ambience.stars }} aria-hidden="true">
                        {STAR_SHADOWS.map((shadow, group) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: the index is the number of the star group the element draws.
                            <i key={group} data-group={group} style={{ boxShadow: shadow }} />
                        ))}
                        {ambience.shootingStars && <b className="octane-daynight-shooting-star" />}
                    </div>
                )}
                {ambience?.moon && <i className="octane-daynight-moon" style={{ left: ambience.moon.x, top: ambience.moon.y }} aria-hidden="true" />}
                {ambience?.sun && (
                    <i className="octane-daynight-sun" data-tone={ambience.sun.tone} style={{ left: ambience.sun.x, top: ambience.sun.y }} aria-hidden="true" />
                )}
                {renderLayers('hotel', [stackScene.hotel])}
                {renderLayers('door', stackScene.doors)}
                {DAY_NIGHT_ROOMS.map((room) => {
                    const target = fitted || isLeaving ? 0 : getDayNightRoomTarget(rooms, room.id);
                    const picture = <img src={url(room.images[stackScene.look])} alt="" draggable={false} />;

                    if (!target)
                        return (
                            <div key={room.id} className="octane-daynight-room" style={boxStyle(room)}>
                                {picture}
                            </div>
                        );

                    return (
                        <BaseButton
                            key={room.id}
                            className="octane-daynight-room is-link"
                            style={boxStyle(room)}
                            aria-label={ROOM_NAMES[room.id]()}
                            onClick={() => CreateLinkEvent(`navigator/goto/${target}`)}
                        >
                            {picture}
                            <i className="octane-daynight-room-arrow" aria-hidden="true" />
                        </BaseButton>
                    );
                })}
                {renderLayers('tint', stackScene.tints)}
                {ambience?.fireflies && (
                    <div className="octane-daynight-fireflies" aria-hidden="true">
                        {DAY_NIGHT_FIREFLIES.map((fly, index) => (
                            <i
                                // biome-ignore lint/suspicious/noArrayIndexKey: the fireflies are a constant list built once; one is only its place in it.
                                key={index}
                                style={
                                    {
                                        left: fly.x,
                                        top: fly.y,
                                        animationDelay: `-${fly.delay}s`,
                                        '--daynight-drift-x': `${fly.driftX}px`,
                                        '--daynight-drift-y': `${fly.driftY}px`
                                    } as CSSProperties
                                }
                            />
                        ))}
                    </div>
                )}
                {ambience?.ghost && !isLeaving && (
                    <div
                        className="octane-daynight-ghost"
                        aria-hidden="true"
                        // A new ghost for every pass. The swap happens as a pass ends, while the ghost is out of sight;
                        // the picture's own bobbing also fires this event, so only the flight itself counts.
                        onAnimationIteration={(event) => {
                            if (event.target === event.currentTarget) setGhost((previous) => pickDayNightGhost(Math.random, previous));
                        }}
                    >
                        <img
                            src={DAY_NIGHT_GHOST_SHEET}
                            alt=""
                            draggable={false}
                            data-ghost={ghost + 1}
                            className={ghostCell.mirrored ? 'is-mirrored' : undefined}
                            style={{ objectPosition: `-${ghostCell.x}px -${ghostCell.y}px` }}
                        />
                    </div>
                )}
            </div>
        );
    };

    return (
        <div
            ref={boxRef}
            className={`octane-daynight-scene${fitted ? ' is-fitted' : ''}`}
            data-look={scene.look}
            data-slot={slot}
            data-testid="hotelview-daynight-scene"
        >
            <div
                className="octane-daynight-stage"
                style={
                    fit
                        ? ({
                              transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})`,
                              '--daynight-detail': getDayNightDetailScale(fit.scale)
                          } as CSSProperties)
                        : undefined
                }
            >
                {renderStack(slot, false)}
                {leavingSlot !== null && renderStack(leavingSlot, true)}
                {fit &&
                    getDayNightTapAreas(fit.scale).map((area) => {
                        const target = getDayNightRoomTarget(rooms, area.id);

                        if (!target) return null;

                        return (
                            <BaseButton
                                key={area.id}
                                className="octane-daynight-tap"
                                style={boxStyle(area)}
                                aria-label={ROOM_NAMES[area.id]()}
                                onClick={() => CreateLinkEvent(`navigator/goto/${target}`)}
                            />
                        );
                    })}
            </div>
        </div>
    );
};
