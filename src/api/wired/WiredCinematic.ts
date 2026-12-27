/**
 * The official wired cinematic camera (AIR CinematicCameraController / CinematicSpeechController / CinematicCameraView):
 * the plain state the client keeps per room, how each operation of the 848 packet changes it, the room engine calls
 * it asks for, and the timing of the fx, darkness and speech bubbles. Everything here is pure so it can be tested
 * without the renderer; the hook `useWiredCinematicEvents` runs the engine calls and sends the packets.
 */

/** Operation codes: the same numbers as the action codes of the boxes (AIR CinematicWiredOperation). */
export const CINEMATIC_OP = {
    STOP: 70,
    SHAKE: 71,
    MOVE: 72,
    FOLLOW: 73,
    ZOOM: 74,
    FX: 75,
    CONTROL: 76,
    DARKNESS: 79,
    SPEECH: 80,
    CLOSE_SPEECH: 86
} as const;

/** AIR applyOperation: without camera control only these are applied; 71-74, 80 and 86 are dropped. */
export const CINEMATIC_UNCONTROLLED_OPS: ReadonlySet<number> = new Set([CINEMATIC_OP.CONTROL, CINEMATIC_OP.STOP, CINEMATIC_OP.FX, CINEMATIC_OP.DARKNESS]);

/** 1992 results. */
export const CINEMATIC_SPEECH_RESULT = { NEXT: 0, TIMEOUT: 1, CANCEL: 2 } as const;

/** Room object categories of the operations: floor and wall furni, and room units by their room index. */
export const CINEMATIC_CATEGORY = { FLOOR: 10, WALL: 20, UNIT: 100 } as const;

/** The letterbox: black bars of 12 % of the height, top and bottom, sliding in and out over 350 ms. */
export const CINEMATIC_LETTERBOX_RATIO = 0.12;

export interface ICinematicOperation {
    readonly code: number;
    readonly params: readonly number[];
    readonly text: string;
}

/** Op 76 as the client reads it. */
export interface ICinematicControl {
    allowWalking: boolean;
    /** The chat bar stays: param 1, and only together with param 7. */
    allowChat: boolean;
    allowUserZoom: boolean;
    /** Param 3 / 100; 0 when the box sent none. */
    initialZoom: number;
    zoomDurationMs: number;
    /** Param 5: not read by AIR (the server enforces it); kept for completeness. */
    allowFurniInteraction: boolean;
    allowSkip: boolean;
    /** Param 7: the room's own speech bubbles stay visible. */
    keepRoomSpeech: boolean;
    allowClickUsers: boolean;
    allowClickFurni: boolean;
}

export const CINEMATIC_FX = {
    DAMAGE: 0,
    POISON: 1,
    DIZZINESS: 2,
    FLASH: 3,
    HEAL: 4,
    SHOCK: 5,
    LOW_HEALTH: 6,
    CLEAR: 8,
    BLUR: 9
} as const;

/** The fx types of the dropdown, in its order (7 does not exist). */
export const CINEMATIC_FX_TYPES: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 8, 9];

export interface ICinematicFx {
    type: number;
    /** 0-1. */
    strength: number;
    /** 0 stays until faded out (types 1, 2, 6 and 9 only). */
    durationMs: number;
    fadeInMs: number;
    startedAt: number;
    /** The strength it had at `startedAt`: an fx started again goes on from where it was. */
    fromStrength: number;
    /** When it first appeared; its pulse, flicker and shake run on from there. */
    bornAt: number;
    shake: boolean;
    /** A fade out to 0 that started at `at`, from the level the fx had then. */
    fadeOut: { at: number; ms: number; from: number } | null;
}

export interface ICinematicDarkness {
    /** Opacity 0-1 the darkness goes to, and where it came from. */
    opacity: number;
    fromOpacity: number;
    /** Light radius in tiles, and where it came from. */
    radius: number;
    fromRadius: number;
    /** 0 circle, 1 isometric, 2 isometric + the object, 3 isometric + everything inside. */
    shape: number;
    /** 0 hard, 1 soft, 2 very soft. */
    edge: number;
    transitionMs: number;
    changedAt: number;
    targetCategory: number;
    /** Below 0: no light, the whole room is dark. */
    targetId: number;
    /** Fading to 0, then gone. */
    disabling: boolean;
}

export interface ICinematicSpeech {
    /** One bubble per speaker: `category:id`. */
    key: string;
    /** Bumped for every bubble, so a timer of a replaced one never completes its successor. */
    generation: number;
    speechId: number;
    category: number;
    objectId: number;
    /** Auto close after the reveal; 0 never. */
    autoCloseMs: number;
    reveal: boolean;
    /** The next button after this many ms; below 0 none. */
    nextAfterMs: number;
    rightSide: boolean;
    text: string;
    startedAt: number;
}

export interface ICinematicState {
    controlled: boolean;
    control: ICinematicControl | null;
    fx: ICinematicFx[];
    darkness: ICinematicDarkness | null;
    speeches: ICinematicSpeech[];
    /** Counter for the speech generations. */
    speechGeneration: number;
}

export const INITIAL_CINEMATIC_STATE: ICinematicState = {
    controlled: false,
    control: null,
    fx: [],
    darkness: null,
    speeches: [],
    speechGeneration: 0
};

export interface ICinematicPermissions {
    allowWalking: boolean;
    allowUserZoom: boolean;
    allowClickUsers: boolean;
    allowClickFurni: boolean;
}

/** What the room engine must do for an operation (IRoomEngine cinematic API). */
export type CinematicEngineCall =
    | { kind: 'control' }
    | { kind: 'permissions'; permissions: ICinematicPermissions }
    | { kind: 'zoom'; scale: number; durationMs: number }
    | { kind: 'stop'; zoomBackMs: number }
    | { kind: 'shake'; strength: number; durationMs: number }
    | { kind: 'move'; x: number; y: number; z: number; durationMs: number; easing: number; targetCategory: number; targetId: number }
    | { kind: 'follow'; objectId: number; category: number };

/** A 1992 the client must send. */
export interface ICinematicSpeechCompletion {
    speechId: number;
    result: number;
}

export interface ICinematicApplyResult {
    state: ICinematicState;
    calls: CinematicEngineCall[];
    completions: ICinematicSpeechCompletion[];
}

const int = (params: readonly number[], index: number, fallback = 0): number => {
    const value = params[index];

    return Number.isFinite(value) ? Math.trunc(value) : fallback;
};

const flag = (params: readonly number[], index: number): boolean => int(params, index) !== 0;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const readCinematicControl = (params: readonly number[]): ICinematicControl => {
    const zoom = int(params, 3);

    return {
        allowWalking: flag(params, 0),
        allowChat: flag(params, 7) && flag(params, 1),
        allowUserZoom: flag(params, 2),
        initialZoom: zoom > 0 ? zoom / 100 : 0,
        zoomDurationMs: Math.max(0, int(params, 4)),
        allowFurniInteraction: flag(params, 5),
        allowSkip: flag(params, 6),
        keepRoomSpeech: flag(params, 7),
        allowClickUsers: flag(params, 8),
        allowClickFurni: flag(params, 9)
    };
};

export const cinematicPermissions = (control: ICinematicControl): ICinematicPermissions => ({
    allowWalking: control.allowWalking,
    allowUserZoom: control.allowUserZoom,
    allowClickUsers: control.allowClickUsers,
    allowClickFurni: control.allowClickFurni
});

/** AIR skipAllowed: controlled and (the box allows skipping, or wired write rights outside play-test mode). */
export const isCinematicSkipAllowed = (controlled: boolean, allowSkip: boolean, canModify: boolean, playTest: boolean): boolean =>
    controlled && (allowSkip || (canModify && !playTest));

/** The chat input goes while controlled, unless op 76 kept it (params 7 and 1). */
export const isCinematicChatHidden = (state: Pick<ICinematicState, 'controlled' | 'control'>): boolean => state.controlled && !state.control?.allowChat;

/** The room's own speech bubbles go while controlled, unless op 76 kept them (param 7). */
export const isCinematicRoomSpeechHidden = (state: Pick<ICinematicState, 'controlled' | 'control'>): boolean =>
    state.controlled && !state.control?.keepRoomSpeech;

// ---------------------------------------------------------------- fx

/** Dizziness, flash and blur work only on a controlled camera (AIR requiresControl). */
export const cinematicFxRequiresControl = (type: number): boolean =>
    type === CINEMATIC_FX.DIZZINESS || type === CINEMATIC_FX.FLASH || type === CINEMATIC_FX.BLUR;

/** Poison, dizziness, low health and blur may stay active (duration 0). */
export const cinematicFxCanStay = (type: number): boolean =>
    type === CINEMATIC_FX.POISON || type === CINEMATIC_FX.DIZZINESS || type === CINEMATIC_FX.LOW_HEALTH || type === CINEMATIC_FX.BLUR;

export const isCinematicFxType = (type: number): boolean => CINEMATIC_FX_TYPES.includes(type);

/** The client's duration: 0 stays for the types that may, everything else at least 1000 ms. */
export const cinematicFxDuration = (type: number, durationMs: number): number => (durationMs <= 0 && cinematicFxCanStay(type) ? 0 : Math.max(1000, durationMs));

/** Heal fades in over half its time; the others over 200 ms at most (200 when they stay). */
export const cinematicFxFadeIn = (type: number, durationMs: number): number => {
    if (type === CINEMATIC_FX.HEAL) return durationMs / 2;

    return durationMs === 0 ? 200 : Math.min(200, durationMs / 2);
};

const FADING_OUT_TYPES = new Set<number>([CINEMATIC_FX.DAMAGE, CINEMATIC_FX.FLASH, CINEMATIC_FX.SHOCK]);

/** How much of its strength an fx shows at `elapsed`, after AIR's curve per type. */
const cinematicFxCurve = (fx: ICinematicFx, elapsed: number): number => {
    const duration = fx.durationMs;

    if (duration === 0) return 1;

    if (fx.type === CINEMATIC_FX.HEAL) {
        const k = elapsed / duration;

        return k < 0.5 ? 1 : Math.sin(Math.PI * k);
    }

    if (FADING_OUT_TYPES.has(fx.type)) {
        const rest = duration - fx.fadeInMs;
        const k = rest > 0 ? Math.max(0, elapsed - fx.fadeInMs) / rest : 1;

        return (1 - k) * (1 - k);
    }

    return (duration - elapsed) / 200;
};

/** The level (0-1) an fx shows at `now`; null once it is over. */
export const cinematicFxLevel = (fx: ICinematicFx, now: number): number | null => {
    if (fx.fadeOut) {
        const left = fx.fadeOut.ms > 0 ? 1 - (now - fx.fadeOut.at) / fx.fadeOut.ms : 0;

        return left > 0 ? fx.fadeOut.from * Math.min(1, left) : null;
    }

    const elapsed = Math.max(0, now - fx.startedAt);

    if (fx.durationMs > 0 && elapsed >= fx.durationMs) return null;

    const faded = fx.fadeInMs > 0 ? Math.min(1, elapsed / fx.fadeInMs) : 1;

    return (fx.fromStrength + (fx.strength - fx.fromStrength) * faded) * clamp(cinematicFxCurve(fx, elapsed), 0, 1);
};

/** How far an fx pushes the drawn room off its place, in screen pixels: only a shock with its shake does. */
export const cinematicFxShake = (fx: ICinematicFx, now: number): { x: number; y: number } => {
    const level = fx.type === CINEMATIC_FX.SHOCK && fx.shake ? (cinematicFxLevel(fx, now) ?? 0) : 0;

    if (level === 0) return { x: 0, y: 0 };

    const age = now - fx.bornAt;

    return { x: Math.sin(age * 0.13) * 12 * level, y: Math.sin(age * 0.17) * 12 * level };
};

const fadeOutFx = (fx: ICinematicFx, now: number, ms: number): ICinematicFx => ({
    ...fx,
    fadeOut: { at: now, ms, from: cinematicFxLevel(fx, now) ?? 0 }
});

/** The fx still showing at `now`. */
export const liveCinematicFx = (fx: readonly ICinematicFx[], now: number): ICinematicFx[] => fx.filter((entry) => cinematicFxLevel(entry, now) !== null);

// ---------------------------------------------------------------- darkness

/** Transition 1 is slow (1 s), anything else fast (0.2 s). */
export const cinematicDarknessTransition = (transition: number): number => (transition === 1 ? 1000 : 200);

/** The darkness at `now`: opacity and radius tweened, `done` once a disabled darkness has faded out. */
export const cinematicDarknessFrame = (darkness: ICinematicDarkness, now: number): { opacity: number; radius: number; done: boolean } => {
    const k = darkness.transitionMs > 0 ? clamp((now - darkness.changedAt) / darkness.transitionMs, 0, 1) : 1;

    return {
        opacity: darkness.fromOpacity + (darkness.opacity - darkness.fromOpacity) * k,
        radius: darkness.fromRadius + (darkness.radius - darkness.fromRadius) * k,
        done: darkness.disabling && k >= 1
    };
};

/** The share of the light radius that is fully lit: hard 224, soft 64, very soft 0 (of 255). */
export const cinematicDarknessInnerRatio = (edge: number): number => (edge === 1 ? 64 : edge === 2 ? 0 : 224) / 255;

/** AIR: radius in tiles times the tile scale, 0.7071 and the canvas scale. */
export const cinematicDarknessRadiusPx = (tiles: number, tileScale: number, canvasScale: number): number => tiles * tileScale * Math.SQRT1_2 * canvasScale;

const fadeOutDarkness = (darkness: ICinematicDarkness, now: number, ms: number): ICinematicDarkness => {
    const frame = cinematicDarknessFrame(darkness, now);

    return {
        ...darkness,
        fromOpacity: frame.opacity,
        fromRadius: frame.radius,
        opacity: 0,
        radius: frame.radius,
        transitionMs: ms,
        changedAt: now,
        disabling: true
    };
};

// ---------------------------------------------------------------- speech

export const cinematicSpeechKey = (category: number, objectId: number): string => `${category}:${objectId}`;

export const readCinematicSpeech = (operation: ICinematicOperation, now: number, generation: number): ICinematicSpeech => {
    const category = int(operation.params, 0);
    const objectId = int(operation.params, 1);

    return {
        key: cinematicSpeechKey(category, objectId),
        generation,
        speechId: int(operation.params, 5),
        category,
        objectId,
        autoCloseMs: Math.max(0, int(operation.params, 2)),
        reveal: flag(operation.params, 3),
        nextAfterMs: int(operation.params, 4, -1),
        rightSide: flag(operation.params, 6),
        text: operation.text ?? '',
        startedAt: now
    };
};

/** The 160 ms fade in before the text starts. */
export const CINEMATIC_SPEECH_FADE_MS = 160;
/** Revealed text: 30 ms per character. */
export const CINEMATIC_SPEECH_CHAR_MS = 30;

export const cinematicSpeechRevealMs = (speech: Pick<ICinematicSpeech, 'reveal' | 'text'>): number =>
    speech.reveal ? speech.text.length * CINEMATIC_SPEECH_CHAR_MS : 0;

/** AIR CinematicSpeechController.update: how much text shows, whether Next shows and whether the bubble timed out. */
export const cinematicSpeechStatus = (
    speech: Pick<ICinematicSpeech, 'reveal' | 'text' | 'autoCloseMs' | 'nextAfterMs'>,
    elapsed: number
): { revealed: number; nextVisible: boolean; timedOut: boolean } => {
    const length = speech.text.length;
    const revealMs = cinematicSpeechRevealMs(speech);
    const timedOut = speech.autoCloseMs > 0 && elapsed >= CINEMATIC_SPEECH_FADE_MS + revealMs + speech.autoCloseMs;
    const nextVisible = !timedOut && speech.nextAfterMs >= 0 && elapsed >= CINEMATIC_SPEECH_FADE_MS + revealMs + speech.nextAfterMs;
    let revealed = speech.reveal ? Math.min(length, Math.floor(Math.max(0, elapsed - CINEMATIC_SPEECH_FADE_MS) / CINEMATIC_SPEECH_CHAR_MS)) : length;

    // Never half a surrogate pair.
    if (revealed > 0 && revealed < length) {
        const code = speech.text.charCodeAt(revealed - 1);

        if (code >= 0xd800 && code <= 0xdbff) revealed--;
    }

    return { revealed, nextVisible, timedOut };
};

/** AIR: 420 px wide, 560 when the text needs it; the font from 20 down to 14 px. */
export const cinematicSpeechLayout = (text: string): { width: number; fontSize: number } => {
    const length = text.length;
    const width = length > 160 ? 560 : 420;

    if (length <= 80) return { width, fontSize: 20 };
    if (length <= 180) return { width, fontSize: 18 };
    if (length <= 280) return { width, fontSize: 16 };

    return { width, fontSize: 14 };
};

export interface ICinematicRect {
    left: number;
    top: number;
    width: number;
    height: number;
}

const overlaps = (a: ICinematicRect, b: ICinematicRect): boolean =>
    a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

/**
 * Where a bubble goes (AIR CinematicSpeechController.place): above its speaker, else below, left or right, the first
 * spot inside the area that misses the bubbles placed already; the area is the room between the letterbox bars.
 */
export const placeCinematicBubble = (
    speaker: ICinematicRect,
    size: { width: number; height: number },
    area: ICinematicRect,
    placed: readonly ICinematicRect[],
    gap = 8
): ICinematicRect => {
    const centreX = speaker.left + speaker.width / 2;
    const centreY = speaker.top + speaker.height / 2;
    const candidates: ICinematicRect[] = [
        { left: centreX - size.width / 2, top: speaker.top - gap - size.height, ...size },
        { left: centreX - size.width / 2, top: speaker.top + speaker.height + gap, ...size },
        { left: speaker.left - gap - size.width, top: centreY - size.height / 2, ...size },
        { left: speaker.left + speaker.width + gap, top: centreY - size.height / 2, ...size }
    ];
    const keepInside = (rect: ICinematicRect): ICinematicRect => ({
        ...rect,
        left: clamp(rect.left, area.left, Math.max(area.left, area.left + area.width - rect.width)),
        top: clamp(rect.top, area.top, Math.max(area.top, area.top + area.height - rect.height))
    });
    const inside = (rect: ICinematicRect) =>
        rect.left >= area.left && rect.top >= area.top && rect.left + rect.width <= area.left + area.width && rect.top + rect.height <= area.top + area.height;

    for (const candidate of candidates) if (inside(candidate) && !placed.some((other) => overlaps(candidate, other))) return candidate;

    // Nothing free: the spot above, kept inside the area and stepped past the bubbles it would cover.
    let rect = keepInside(candidates[0]);

    for (let guard = 0; guard < placed.length; guard++) {
        const covered = placed.find((other) => overlaps(rect, other));

        if (!covered) break;

        rect = keepInside({ ...rect, top: covered.top + covered.height + gap });
    }

    return rect;
};

// ---------------------------------------------------------------- operations

/** Is the speaker of a speech there? Category 100 by room index. */
export type CinematicSpeakerCheck = (category: number, objectId: number) => boolean;

const stopFx = (state: ICinematicState, now: number, stopEffects: boolean): ICinematicFx[] => {
    const kept = state.fx.filter((fx) => !cinematicFxRequiresControl(fx.type));

    return stopEffects ? kept.map((fx) => fadeOutFx(fx, now, 1000)) : kept;
};

const applyFx = (state: ICinematicState, params: readonly number[], now: number): ICinematicState => {
    const type = int(params, 0);

    if (!isCinematicFxType(type)) return state;
    if (cinematicFxRequiresControl(type) && !state.controlled) return state;

    if (type === CINEMATIC_FX.CLEAR) {
        const ms = Math.max(1000, int(params, 1));

        return { ...state, fx: state.fx.map((fx) => fadeOutFx(fx, now, ms)) };
    }

    const strength = clamp(int(params, 2), 0, 100) / 100;
    const durationMs = cinematicFxDuration(type, int(params, 1));
    const found = state.fx.find((fx) => fx.type === type);
    const current = found && cinematicFxLevel(found, now) !== null ? found : null;

    if (strength <= 0) {
        if (!current) return state;

        const faded = fadeOutFx(current, now, Math.max(200, durationMs));

        return { ...state, fx: state.fx.map((fx) => (fx.type === type ? faded : fx)) };
    }

    const shake = type === CINEMATIC_FX.SHOCK && flag(params, 3);
    const next: ICinematicFx = {
        type,
        strength,
        durationMs,
        fadeInMs: cinematicFxFadeIn(type, durationMs),
        startedAt: now,
        fromStrength: current ? (cinematicFxLevel(current, now) ?? 0) : 0,
        bornAt: current ? current.bornAt : now,
        shake,
        fadeOut: null
    };

    return {
        ...state,
        fx: current ? state.fx.map((fx) => (fx.type === type ? next : fx)) : [...state.fx.filter((fx) => fx.type !== type), next]
    };
};

const applyDarkness = (state: ICinematicState, params: readonly number[], now: number): ICinematicState => {
    const transitionMs = cinematicDarknessTransition(int(params, 5));

    if (int(params, 0) !== 0) return state.darkness ? { ...state, darkness: fadeOutDarkness(state.darkness, now, transitionMs) } : state;

    const current = state.darkness ? cinematicDarknessFrame(state.darkness, now) : null;
    const radius = Math.max(0, int(params, 2));

    return {
        ...state,
        darkness: {
            opacity: clamp(int(params, 1), 0, 100) / 100,
            fromOpacity: current?.opacity ?? 0,
            radius,
            fromRadius: current?.radius ?? radius,
            shape: clamp(int(params, 3), 0, 3),
            edge: clamp(int(params, 4), 0, 2),
            transitionMs,
            changedAt: now,
            targetCategory: int(params, 6),
            targetId: int(params, 7, -1),
            disabling: false
        }
    };
};

/**
 * AIR CinematicCameraController.applyOperation for one operation. Returns the next state, the room engine calls and
 * the 1992s to send (only a speech whose speaker is missing at its start sends one here).
 */
export const applyCinematicOperation = (
    state: ICinematicState,
    operation: ICinematicOperation,
    now: number,
    speakerExists: CinematicSpeakerCheck | null = null
): ICinematicApplyResult => {
    const calls: CinematicEngineCall[] = [];
    const completions: ICinematicSpeechCompletion[] = [];
    const params = operation.params ?? [];
    const code = operation.code;

    if (!state.controlled && !CINEMATIC_UNCONTROLLED_OPS.has(code)) return { state, calls, completions };

    let next = state;

    switch (code) {
        case CINEMATIC_OP.CONTROL: {
            const control = readCinematicControl(params);

            calls.push({ kind: 'control' }, { kind: 'permissions', permissions: cinematicPermissions(control) });

            if (control.initialZoom > 0) calls.push({ kind: 'zoom', scale: control.initialZoom, durationMs: control.zoomDurationMs });

            next = { ...state, controlled: true, control };
            break;
        }
        case CINEMATIC_OP.STOP: {
            const stopEffects = int(params, 1) === 1;

            if (state.controlled) calls.push({ kind: 'stop', zoomBackMs: Math.max(0, int(params, 0)) });

            next = {
                ...state,
                controlled: false,
                control: null,
                speeches: [],
                fx: state.controlled || stopEffects ? stopFx(state, now, stopEffects) : state.fx,
                darkness: stopEffects && state.darkness ? fadeOutDarkness(state.darkness, now, 200) : state.darkness
            };
            break;
        }
        case CINEMATIC_OP.SHAKE:
            calls.push({ kind: 'shake', strength: Math.max(0, int(params, 1)), durationMs: Math.max(0, int(params, 0)) });
            break;
        case CINEMATIC_OP.MOVE:
            calls.push({
                kind: 'move',
                durationMs: Math.max(100, int(params, 0)),
                easing: int(params, 1),
                x: int(params, 2) / 1000,
                y: int(params, 3) / 1000,
                z: int(params, 4) / 1000,
                targetCategory: int(params, 5, -1),
                targetId: int(params, 6, -1)
            });
            break;
        case CINEMATIC_OP.FOLLOW:
            calls.push({ kind: 'follow', category: int(params, 0), objectId: int(params, 1) });
            break;
        case CINEMATIC_OP.ZOOM:
            calls.push({ kind: 'zoom', scale: clamp(int(params, 1), 50, 1600) / 100, durationMs: Math.max(0, int(params, 0)) });
            break;
        case CINEMATIC_OP.FX:
            next = applyFx(state, params, now);
            break;
        case CINEMATIC_OP.DARKNESS:
            next = applyDarkness(state, params, now);
            break;
        case CINEMATIC_OP.SPEECH: {
            const generation = state.speechGeneration + 1;
            const speech = readCinematicSpeech(operation, now, generation);

            // A new bubble of the same speaker replaces the old one; the old one sends nothing.
            const others = state.speeches.filter((entry) => entry.key !== speech.key);

            if (speakerExists && !speakerExists(speech.category, speech.objectId)) {
                completions.push({ speechId: speech.speechId, result: CINEMATIC_SPEECH_RESULT.CANCEL });
                next = { ...state, speeches: others, speechGeneration: generation };
                break;
            }

            next = { ...state, speeches: [...others, speech], speechGeneration: generation };
            break;
        }
        case CINEMATIC_OP.CLOSE_SPEECH: {
            const key = cinematicSpeechKey(int(params, 0), int(params, 1));

            if (state.speeches.some((speech) => speech.key === key)) next = { ...state, speeches: state.speeches.filter((speech) => speech.key !== key) };
            break;
        }
    }

    return { state: next, calls, completions };
};

/** Applies operations in order. */
export const applyCinematicOperations = (
    state: ICinematicState,
    operations: readonly ICinematicOperation[],
    now: number,
    speakerExists: CinematicSpeakerCheck | null = null
): ICinematicApplyResult =>
    operations.reduce<ICinematicApplyResult>(
        (result, operation) => {
            const step = applyCinematicOperation(result.state, operation, now, speakerExists);

            return { state: step.state, calls: [...result.calls, ...step.calls], completions: [...result.completions, ...step.completions] };
        },
        { state, calls: [], completions: [] }
    );

/**
 * A room object went away: its bubble is cancelled (1992 with 2) and a darkness aimed at it leaves the whole room dark.
 */
export const cinematicObjectRemoved = (state: ICinematicState, category: number, objectId: number): ICinematicApplyResult => {
    const key = cinematicSpeechKey(category, objectId);
    const removed = state.speeches.find((speech) => speech.key === key) ?? null;
    let next = state;

    if (removed) next = { ...next, speeches: next.speeches.filter((speech) => speech !== removed) };

    const darkness = next.darkness;

    if (darkness && darkness.targetId >= 0 && darkness.targetId === objectId && darkness.targetCategory === category)
        next = { ...next, darkness: { ...darkness, targetId: -1 } };

    return { state: next, calls: [], completions: removed ? [{ speechId: removed.speechId, result: CINEMATIC_SPEECH_RESULT.CANCEL }] : [] };
};
