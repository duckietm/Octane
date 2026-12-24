import { GetRoomEngine, GetSessionDataManager, RoomObjectVariable } from '@octane/renderer';
import { type FC, useEffect, useRef, useState } from 'react';
import { GetRoomObjectBounds, localizeWithFallback } from '../../../../api';
import { GetRoomSession } from '../../../../api/octane/session/GetRoomSession';
import {
    CINEMATIC_CATEGORY,
    CINEMATIC_LETTERBOX_RATIO,
    CINEMATIC_SPEECH_FADE_MS,
    CINEMATIC_SPEECH_RESULT,
    cinematicSpeechLayout,
    cinematicSpeechStatus,
    type ICinematicRect,
    type ICinematicSpeech,
    placeCinematicBubble
} from '../../../../api/wired/WiredCinematic';
import { type CinematicSpeechMarkup, parseCinematicSpeechMarkup } from '../../../../api/wired/WiredCinematicSpeechMarkup';
import { LayoutAvatarImageView, LayoutPetImageView, LayoutRoomObjectImageView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { completeCinematicSpeech } from '../../../../hooks/wired/useWiredCinematicEvents';
import { WiredCinematicSpeechText } from './WiredCinematicSpeechText';

/** How often the bubbles look at their clock and their speaker (the reveal is 30 ms per character). */
export const CINEMATIC_SPEECH_TICK_MS = 30;

/** RoomObjectType.PET of the unit list. */
const UNIT_TYPE_PET = 2;

export interface ICinematicSpeaker {
    name: string;
    /** 'avatar' (users and bots), 'pet' or 'furni'. */
    kind: 'avatar' | 'pet' | 'furni';
    figure: string;
}

/** AIR setUser / setFurniture: the speaker's name and picture. */
export const resolveCinematicSpeaker = (roomId: number, category: number, objectId: number): ICinematicSpeaker => {
    try {
        if (category === CINEMATIC_CATEGORY.UNIT) {
            const user = GetRoomSession()?.userDataManager?.getUserDataByIndex(objectId);

            return { name: user?.name ?? '', kind: user?.type === UNIT_TYPE_PET ? 'pet' : 'avatar', figure: user?.figure ?? '' };
        }

        const object = GetRoomEngine()?.getRoomObject(roomId, objectId, category);
        const typeId = object?.model?.getValue<number>(RoomObjectVariable.FURNITURE_TYPE_ID) ?? 0;
        const data =
            category === CINEMATIC_CATEGORY.FLOOR ? GetSessionDataManager()?.getFloorItemData(typeId) : GetSessionDataManager()?.getWallItemData(typeId);

        return { name: data?.name || object?.type || '', kind: 'furni', figure: '' };
    } catch {
        return { name: '', kind: 'furni', figure: '' };
    }
};

interface IBubbleFrame {
    speech: ICinematicSpeech;
    markup: CinematicSpeechMarkup;
    speaker: ICinematicSpeaker;
    revealed: number;
    nextVisible: boolean;
    rect: ICinematicRect | null;
    fontSize: number;
}

/** The markup of a bubble, read once. */
const markups = new WeakMap<ICinematicSpeech, CinematicSpeechMarkup>();

const markupOf = (speech: ICinematicSpeech): CinematicSpeechMarkup => {
    const known = markups.get(speech);

    if (known) return known;

    const markup = parseCinematicSpeechMarkup(speech.text);

    markups.set(speech, markup);

    return markup;
};

const prefersReducedMotion = (): boolean => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A rough height for the placement: the portrait, or the lines the text takes at its font size. */
const estimateHeight = (text: string, width: number, fontSize: number): number => {
    const charsPerLine = Math.max(8, Math.floor((width - 120) / (fontSize * 0.55)));
    const lines = Math.max(1, Math.ceil(text.length / charsPerLine));

    return Math.max(96, lines * fontSize * 1.3 + 64);
};

/** One step of the layer: timeouts end their bubble (1992 with 1), the rest is placed round its speaker. */
const frameBubbles = (roomId: number, speeches: readonly ICinematicSpeech[], handheld: boolean, now: number): IBubbleFrame[] => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const bar = height * CINEMATIC_LETTERBOX_RATIO;
    const area: ICinematicRect = { left: 12, top: bar + 12, width: Math.max(0, width - 24), height: Math.max(0, height - 2 * bar - 24) };
    const placed: ICinematicRect[] = [];
    const frames: IBubbleFrame[] = [];

    for (const speech of speeches) {
        const markup = markupOf(speech);
        const status = cinematicSpeechStatus({ ...speech, text: markup.text }, now - speech.startedAt);

        if (status.timedOut) {
            completeCinematicSpeech(speech.key, speech.generation, CINEMATIC_SPEECH_RESULT.TIMEOUT);
            continue;
        }

        const layout = cinematicSpeechLayout(markup.text);
        const bubbleWidth = handheld ? Math.min(layout.width, width - 24) : layout.width;
        const fontSize = handheld ? Math.min(layout.fontSize, 16) : layout.fontSize;
        const bounds = GetRoomObjectBounds(roomId, speech.objectId, speech.category);
        let rect: ICinematicRect | null = null;

        if (bounds && bounds.width > 0) {
            rect = placeCinematicBubble(
                { left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height },
                { width: bubbleWidth, height: estimateHeight(markup.text, bubbleWidth, fontSize) },
                area,
                placed
            );
            placed.push(rect);
        }

        frames.push({
            speech,
            markup,
            speaker: resolveCinematicSpeaker(roomId, speech.category, speech.objectId),
            revealed: status.revealed,
            nextVisible: status.nextVisible,
            rect,
            fontSize
        });
    }

    return frames;
};

const SpeakerPicture: FC<{ roomId: number; speech: ICinematicSpeech; speaker: ICinematicSpeaker }> = ({ roomId, speech, speaker }) => {
    const direction = speech.rightSide ? 4 : 2;

    if (speaker.kind === 'avatar' && speaker.figure) return <LayoutAvatarImageView direction={direction} figure={speaker.figure} headOnly={true} />;
    if (speaker.kind === 'pet' && speaker.figure) return <LayoutPetImageView direction={direction} figure={speaker.figure} headOnly={true} />;

    return <LayoutRoomObjectImageView category={speech.category} direction={direction} objectId={speech.objectId} roomId={roomId} />;
};

/**
 * The cinematic speech bubbles (AIR CinematicSpeechView): one per speaker, placed round it between the letterbox bars,
 * the text revealed at 30 ms per character, "Next" after its delay, gone after its time. Each bubble sends 1992 once
 * (Next 0, time 1); one replaced by a new speech or closed by wired sends nothing. While Next is offered a click
 * anywhere on the card is Next. A bubble that ends fades out where it stood, unless its room is gone.
 */
export const WiredCinematicSpeechView: FC<{ roomId: number; speeches: readonly ICinematicSpeech[]; handheld?: boolean }> = ({
    roomId,
    speeches,
    handheld = false
}) => {
    const [frames, setFrames] = useState<IBubbleFrame[]>([]);
    const [closing, setClosing] = useState<IBubbleFrame[]>([]);
    const shownRef = useRef<{ roomId: number; frames: IBubbleFrame[] }>({ roomId, frames: [] });

    useEffect(() => {
        const step = () => {
            const next = frameBubbles(roomId, speeches, handheld, Date.now());
            const shown = shownRef.current;

            shownRef.current = { roomId, frames: next };
            setFrames(next);

            if (shown.roomId !== roomId) {
                setClosing([]);

                return;
            }

            const ended = shown.frames.filter((frame) => frame.rect && !next.some((other) => other.speech === frame.speech));

            if (ended.length && !prefersReducedMotion()) setClosing((current) => [...current, ...ended]);
        };

        step();

        if (!speeches.length) return;

        const interval = window.setInterval(step, CINEMATIC_SPEECH_TICK_MS);

        return () => window.clearInterval(interval);
    }, [roomId, speeches, handheld]);

    useEffect(() => {
        if (!closing.length) return;

        const timeout = window.setTimeout(() => setClosing([]), CINEMATIC_SPEECH_FADE_MS);

        return () => window.clearTimeout(timeout);
    }, [closing]);

    if (!frames.length && !closing.length) return null;

    const nextLabel = localizeWithFallback('cinematic.speech.next', 'Next');

    return (
        <NativeTextTree>
            <div className={`octane-wired-cinematic__speeches${handheld ? ' is-handheld' : ''}`} data-testid="wired-cinematic-speeches">
                {[...closing.map((frame) => ({ frame, isClosing: true })), ...frames.map((frame) => ({ frame, isClosing: false }))].map(
                    ({ frame, isClosing }) => {
                        const next =
                            frame.nextVisible && !isClosing
                                ? () => completeCinematicSpeech(frame.speech.key, frame.speech.generation, CINEMATIC_SPEECH_RESULT.NEXT)
                                : undefined;

                        return (
                            <section
                                key={`${frame.speech.key}:${frame.speech.generation}`}
                                aria-hidden={isClosing || undefined}
                                aria-label={frame.speaker.name}
                                className={`octane-wired-cinematic__bubble${frame.speech.rightSide ? ' is-right' : ''}${next ? ' has-next' : ''}${isClosing ? ' is-closing' : ''}`}
                                data-testid={isClosing ? 'wired-cinematic-bubble-closing' : 'wired-cinematic-bubble'}
                                hidden={!frame.rect}
                                style={
                                    frame.rect ? { left: frame.rect.left, top: frame.rect.top, width: frame.rect.width, fontSize: frame.fontSize } : undefined
                                }
                                onClick={next}
                            >
                                <div className="octane-wired-cinematic__portrait">
                                    <SpeakerPicture roomId={roomId} speaker={frame.speaker} speech={frame.speech} />
                                </div>
                                <div className="octane-wired-cinematic__bubble-body">
                                    {frame.speaker.name && <h4 className="octane-wired-cinematic__speaker">{frame.speaker.name}</h4>}
                                    <p
                                        className="octane-wired-cinematic__text"
                                        data-testid="wired-cinematic-text"
                                        style={frame.markup.color ? { color: frame.markup.color } : undefined}
                                    >
                                        {frame.markup.nodes ? (
                                            <WiredCinematicSpeechText nodes={frame.markup.nodes} revealed={frame.revealed} />
                                        ) : (
                                            frame.markup.text.slice(0, frame.revealed)
                                        )}
                                    </p>
                                    {next && (
                                        <BaseButton
                                            className="octane-wired-cinematic__next"
                                            data-testid="wired-cinematic-next"
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                next();
                                            }}
                                        >
                                            {nextLabel}
                                        </BaseButton>
                                    )}
                                </div>
                            </section>
                        );
                    }
                )}
            </div>
        </NativeTextTree>
    );
};
