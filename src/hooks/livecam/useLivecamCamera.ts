import { GetRoomEngine, Vector3d } from '@octane/renderer';
import { useEffect } from 'react';
import { LIVECAM_REST_MS, type LivecamTourStop, livecamFloor, livecamTourSpeed, planLivecamTour } from '../../api/livecam/LivecamTour';

const CANVAS_ID = 1;
/** The cinematic camera's "ease in and out". */
const EASE_IN_OUT = 4;
const RETRY_MS = 500;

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

    const floor = livecamFloor(map.width, map.height, (x, y) => walls.getHeight(x, y));

    if (!floor.length) return null;

    const scale = Math.abs(canvas.scale);
    const stops = planLivecamTour(
        floor.map(({ x, y, z }) => geometry.getScreenPoint(new Vector3d(x, y, z))),
        canvas.width / scale,
        canvas.height / scale
    );
    // The camera is told where to look in tiles: from the picture back to the floor at height 0.
    const origin = geometry.getScreenPoint(new Vector3d(0, 0, 0));
    const alongX = geometry.getScreenPoint(new Vector3d(1, 0, 0));
    const alongY = geometry.getScreenPoint(new Vector3d(0, 1, 0));
    const [ax, ay, bx, by] = [alongX.x - origin.x, alongX.y - origin.y, alongY.x - origin.x, alongY.y - origin.y];
    const area = ax * by - ay * bx;

    if (!area) return null;

    return stops.map((stop) => {
        const x = stop.x - origin.x;
        const y = stop.y - origin.y;

        return { ...stop, tileX: (x * by - y * bx) / area, tileY: (y * ax - x * ay) / area };
    });
};

/**
 * The livecam's camera man: in a room larger than the screen the view glides along its top, right, bottom and left, where
 * there is floor, for as long as the room is on air. It uses the room engine's cinematic camera, so the names and the chat
 * move along. A room that fits stands still.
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
                // It fits: back to the normal view, until the screen changes.
                if (engine.isCinematicCameraControlled(roomId)) engine.setCinematicCameraControl(roomId, false);
                return;
            }

            const leg = round[next];
            const from = last ?? round[round.length - 1];
            const duration = Math.max(1000, (Math.hypot(leg.x - from.x, leg.y - from.y) / livecamTourSpeed(round, turnSeconds)) * 1000);

            if (!engine.isCinematicCameraControlled(roomId) && !engine.setCinematicCameraControl(roomId, true)) {
                timer = window.setTimeout(step, RETRY_MS);
                return;
            }

            engine.moveCinematicCamera(roomId, leg.tileX, leg.tileY, 0, duration, EASE_IN_OUT);
            last = leg;
            next++;
            timer = window.setTimeout(step, duration + (leg.rest ? LIVECAM_REST_MS : 0));
        };
        const restart = () => {
            window.clearTimeout(timer);
            round = null;
            timer = window.setTimeout(step, RETRY_MS);
        };

        // The room is shown as it opens first.
        timer = window.setTimeout(step, LIVECAM_REST_MS);
        window.addEventListener('resize', restart);

        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('resize', restart);
            GetRoomEngine().setCinematicCameraControl(roomId, false);
        };
    }, [roomId, turnSeconds]);
};
