import { GetRoomEngine, Vector3d } from '@octane/renderer';
import { useEffect } from 'react';
import { LIVECAM_HOP_MS, LIVECAM_REST_MS, type LivecamTourStop, livecamFloor, livecamTourSpeed, planLivecamTour } from '../../api/livecam/LivecamTour';

const CANVAS_ID = 1;
/** The cinematic camera's "ease in and out". */
const EASE_IN_OUT = 4;
const RETRY_MS = 500;
const SETTLED_CHECK_MS = 5000;

interface Leg extends LivecamTourStop {
    tileX: number;
    tileY: number;
}

/** The round through the room as it is now; null while the room or its floor is not there yet. */
const planRound = (roomId: number): Leg[] | null => {
    const engine = GetRoomEngine();
    const canvas = engine.getRoomInstanceRenderingCanvas(roomId, CANVAS_ID);
    const geometry = engine.getRoomInstanceGeometry(roomId, CANVAS_ID);
    const map = engine.getFurnitureStackingHeightMap(roomId);
    const walls = engine.getLegacyWallGeometry(roomId);

    if (!canvas || !geometry || !map || !walls || !(Math.abs(canvas.scale) > 0)) return null;

    // Which tiles are floor only the stacking map knows: the wall map keeps a tile without floor at the wall's height,
    // without its sign, so it looks like floor at that height. With no area left out and "stackable", its location
    // check asks nothing but whether the tile is a room tile. The height comes from the wall map.
    const floor = livecamFloor(map.width, map.height, (x, y) => (map.validateLocation(x, y, 1, 1, 0, 0, 0, 0, true) ? walls.getHeight(x, y) : Number.NaN));

    if (!floor.length) return null;

    const scale = Math.abs(canvas.scale);
    // The camera is told where to look in tiles: from the picture back to the floor at height 0.
    const origin = geometry.getScreenPoint(new Vector3d(0, 0, 0));
    const alongX = geometry.getScreenPoint(new Vector3d(1, 0, 0));
    const alongY = geometry.getScreenPoint(new Vector3d(0, 1, 0));
    const [ax, ay, bx, by] = [alongX.x - origin.x, alongX.y - origin.y, alongY.x - origin.x, alongY.y - origin.y];
    const area = ax * by - ay * bx;

    if (!area) return null;

    const tiles = floor.flatMap(({ x, y, z }) => {
        const point = geometry.getScreenPoint(new Vector3d(x, y, z));

        return point ? [{ x: point.x, y: point.y, tileX: x, tileY: y }] : [];
    });

    if (!tiles.length) return null;

    const stops = planLivecamTour(tiles, canvas.width / scale, canvas.height / scale, Math.abs(area));

    return stops.map((stop) => {
        const x = stop.x - origin.x;
        const y = stop.y - origin.y;

        return { ...stop, tileX: (x * by - y * bx) / area, tileY: (y * ax - x * ay) / area };
    });
};

/**
 * The livecam's camera man, for as long as the room is on air. A room that fits the screen is shown in its middle. In a
 * bigger one the view glides along each island of floor, always on views that floor fills well, and hops from island to
 * island. It uses the room engine's cinematic camera, so the names and the chat move along.
 */
export const useLivecamCamera = (roomId: number, turnSeconds: number): void => {
    useEffect(() => {
        if (roomId <= 0) return;

        let timer = 0;
        let round: Leg[] | null = null;
        let next = 0;
        let last: Leg | null = null;

        const step = () => {
            const engine = GetRoomEngine();

            // Planned again every round: the floor may have been changed meanwhile.
            if (!round || next >= round.length) {
                round = planRound(roomId);
                next = 0;
            }

            if (!round) {
                timer = window.setTimeout(step, RETRY_MS);
                return;
            }

            if (!round.length) {
                // Nothing to plan (no screen): back to the normal view, until the screen changes.
                if (engine.isCinematicCameraControlled(roomId)) engine.setCinematicCameraControl(roomId, false);
                return;
            }

            const leg = round[next];
            const from = last ?? round[round.length - 1];
            // The first move leaves wherever the room opened, and a hop crosses to another island: both quickly.
            const duration =
                !last || leg.hop ? LIVECAM_HOP_MS : Math.max(1000, (Math.hypot(leg.x - from.x, leg.y - from.y) / livecamTourSpeed(round, turnSeconds)) * 1000);

            if (!engine.isCinematicCameraControlled(roomId) && !engine.setCinematicCameraControl(roomId, true)) {
                timer = window.setTimeout(step, RETRY_MS);
                return;
            }

            engine.moveCinematicCamera(roomId, leg.tileX, leg.tileY, 0, duration, EASE_IN_OUT);
            last = leg;
            next++;

            // A room that fits is one stop: looked at again now and then, in case the room was loaded anew meanwhile.
            if (round.length === 1) {
                round = null;
                timer = window.setTimeout(step, SETTLED_CHECK_MS);
                return;
            }

            timer = window.setTimeout(step, duration + (leg.rest ? LIVECAM_REST_MS : 0));
        };
        const restart = () => {
            window.clearTimeout(timer);
            round = null;
            timer = window.setTimeout(step, RETRY_MS);
        };

        // Straight to the first stop: where the room opens may show no floor at all.
        timer = window.setTimeout(step, RETRY_MS);
        window.addEventListener('resize', restart);

        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('resize', restart);
            GetRoomEngine().setCinematicCameraControl(roomId, false);
        };
    }, [roomId, turnSeconds]);
};
