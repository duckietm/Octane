import { type CSSProperties, type FC, type RefObject, useState } from 'react';
import {
    getPveEnemiesText,
    getPveHealthPercent,
    getPveHealthTone,
    getPveWaveText,
    INITIAL_SNOWBALL_COUNT,
    type SnowWarAvatarState,
    type SnowWarSnowmanState
} from '../../../../api/snowwar';
import { BaseButton } from '../../../../common/BaseButton';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../common/ToggleButton';
import { SNOWWAR_TOUCH_THROW_MODES, type SnowWarTouchThrowMode } from './SnowWarArenaInput';
import { localizeWithFallback } from './SnowWarErrorTexts';

/** A player's energy runs from 0 to 5 (AIR's ui_me_health_0..5). */
const SNOWWAR_MAX_HEALTH = 5;

export interface HandheldSnowWarHudViewProps {
    phase: string;
    clock: string;
    ownAvatar: SnowWarAvatarState | null;
    blueScore: number;
    redScore: number;
    /** Cooperative "Snowman defence" mode: the snowman and how the match stands. */
    snowman?: SnowWarSnowmanState | null;
    /** What a tap in the arena does (there is no Shift or Alt on a phone). */
    throwMode: SnowWarTouchThrowMode;
    chatInput: string;
    chatInputRef: RefObject<HTMLInputElement | null>;
    onThrowMode: (mode: SnowWarTouchThrowMode) => void;
    onChatInput: (value: string) => void;
    onSubmitChat: () => void;
    onExit: () => void;
    onCreateSnowball: () => void;
}

/**
 * The game HUD on a phone, in the Octane handheld look (HandheldSnowWar.css): a strip at the top with leaving, the
 * scores (or the cooperative wave and snowman) and the clock; at the bottom the player's own energy, snowballs and
 * score, the chips that say what a tap does, the chat and one big button to scoop up a snowball.
 */
export const HandheldSnowWarHudView: FC<HandheldSnowWarHudViewProps> = ({
    phase,
    clock,
    ownAvatar,
    blueScore,
    redScore,
    snowman = null,
    throwMode,
    chatInput,
    chatInputRef,
    onThrowMode,
    onChatInput,
    onSubmitChat,
    onExit,
    onCreateSnowball
}) => {
    const [chatOpen, setChatOpen] = useState(false);
    const health = Math.max(0, Math.min(SNOWWAR_MAX_HEALTH, ownAvatar?.health ?? 0));
    const snowballs = Math.max(0, Math.min(INITIAL_SNOWBALL_COUNT, ownAvatar?.snowballCount ?? 0));
    const snowmanPercent = snowman ? getPveHealthPercent(snowman) : 0;
    const leaveLabel = localizeWithFallback('snowwar.exit.title', 'Leave game?');
    const scoopLabel = localizeWithFallback('snowwar.make_snowball', 'Scoop up a snowball');
    const chatLabel = localizeWithFallback('widgets.chatinput.default', 'Click here to chat');

    return (
        <NativeTextTree>
            <div className="octane-handheld-snowwar-hud">
                <div className="octane-handheld-snowwar-hud__top">
                    <BaseButton type="button" className="octane-handheld-snowwar-hud__leave" aria-label={leaveLabel} onClick={onExit}>
                        <svg aria-hidden="true" viewBox="0 0 12 12">
                            <path d="M2 2 L10 10 M10 2 L2 10" />
                        </svg>
                    </BaseButton>

                    {!snowman && (
                        <div className="octane-handheld-snowwar-hud__scores">
                            <span className="octane-handheld-snowwar-hud__score is-blue" aria-label={localizeWithFallback('snowwar.team.blue', 'Blue Team')}>
                                {blueScore}
                            </span>
                            <span className="octane-handheld-snowwar-hud__score is-red" aria-label={localizeWithFallback('snowwar.team.red', 'Red Team')}>
                                {redScore}
                            </span>
                        </div>
                    )}

                    {snowman && (
                        <div className="octane-handheld-snowwar-hud__pve">
                            <div className="octane-handheld-snowwar-hud__pve-line">
                                <b>{getPveWaveText(localizeWithFallback('snowwar.pve.wave', 'Wave %current%/%total%'), snowman.wave, snowman.totalWaves)}</b>
                                <span>{getPveEnemiesText(localizeWithFallback('snowwar.pve.enemies', 'Enemies left: %count%'), snowman.enemiesRemaining)}</span>
                            </div>
                            <div className="octane-handheld-snowwar-hud__pve-health">
                                <span>{localizeWithFallback('snowwar.pve.snowman', 'Snowman')}</span>
                                <div
                                    className={`octane-handheld-snowwar-hud__bar is-${getPveHealthTone(snowmanPercent)}`}
                                    style={{ '--hh-fill': `${snowmanPercent}%` } as CSSProperties}
                                >
                                    <i />
                                </div>
                                <span>
                                    {snowman.hitPoints}/{snowman.maxHitPoints}
                                </span>
                            </div>
                        </div>
                    )}

                    <div className="octane-handheld-snowwar-hud__clock">
                        <b>{clock}</b>
                        <span>{localizeWithFallback('snowwar.hud.time_left', 'Time left')}</span>
                    </div>
                </div>

                <div className="octane-handheld-snowwar-hud__bottom">
                    {ownAvatar && (
                        <div className="octane-handheld-snowwar-hud__me">
                            <div
                                className="octane-handheld-snowwar-hud__energy"
                                role="img"
                                aria-label={`${localizeWithFallback('snowwar.hud.energy', 'Energy')} ${health}/${SNOWWAR_MAX_HEALTH}`}
                            >
                                {Array.from({ length: SNOWWAR_MAX_HEALTH }, (_, index) => (
                                    <i key={index} className={index < health ? 'is-on' : ''} />
                                ))}
                            </div>
                            <div className="octane-handheld-snowwar-hud__points" aria-label={localizeWithFallback('snowwar.hud.score', 'Your score')}>
                                {ownAvatar.score}
                            </div>
                        </div>
                    )}

                    {!chatOpen && (
                        <BaseButton
                            type="button"
                            className="octane-handheld-snowwar-hud__chat"
                            aria-label={localizeWithFallback('octane.handheld.hud.chat', 'Chat')}
                            onClick={() => setChatOpen(true)}
                        >
                            <svg aria-hidden="true" viewBox="0 0 20 20">
                                <path d="M3 4 H17 V13 H9 L5 17 V13 H3 Z" />
                            </svg>
                        </BaseButton>
                    )}

                    {chatOpen && (
                        <form
                            className="octane-handheld-snowwar-hud__chatline"
                            onSubmit={(event) => {
                                event.preventDefault();
                                onSubmitChat();
                            }}
                        >
                            <input
                                ref={chatInputRef}
                                autoFocus
                                aria-label={chatLabel}
                                className="octane-handheld-snowwar-hud__field"
                                enterKeyHint="send"
                                maxLength={100}
                                placeholder={localizeWithFallback('snowwar.chat.placeholder', 'Say something')}
                                type="text"
                                value={chatInput}
                                onChange={(event) => onChatInput(event.target.value)}
                            />
                            <BaseButton type="submit" className="octane-handheld-snowwar-hud__send" disabled={!chatInput.trim()}>
                                {localizeWithFallback('snowwar.chat.send', 'Send')}
                            </BaseButton>
                            <BaseButton
                                type="button"
                                className="octane-handheld-snowwar-hud__chat-close"
                                aria-label={localizeWithFallback('octane.handheld.hud.chat_close', 'Close chat')}
                                onClick={() => setChatOpen(false)}
                            >
                                <svg aria-hidden="true" viewBox="0 0 12 12">
                                    <path d="M2 2 L10 10 M10 2 L2 10" />
                                </svg>
                            </BaseButton>
                        </form>
                    )}

                    {!chatOpen && (
                        <div
                            className="octane-handheld-snowwar-hud__modes"
                            role="group"
                            aria-label={localizeWithFallback('snowwar.touch.title', 'A tap in the arena')}
                        >
                            {SNOWWAR_TOUCH_THROW_MODES.map((option) => (
                                <ToggleButton
                                    key={option.mode}
                                    type="button"
                                    className="octane-handheld-snowwar-hud__mode"
                                    pressed={throwMode === option.mode}
                                    onClick={() => onThrowMode(option.mode)}
                                >
                                    {localizeWithFallback(option.nameKey, option.nameFallback)}
                                </ToggleButton>
                            ))}
                        </div>
                    )}

                    {ownAvatar && (
                        <BaseButton
                            type="button"
                            className="octane-handheld-snowwar-hud__ball"
                            aria-label={scoopLabel}
                            disabled={phase !== 'playing' || ownAvatar.snowballCount >= INITIAL_SNOWBALL_COUNT}
                            onClick={onCreateSnowball}
                        >
                            <i aria-hidden="true" />
                            <span>
                                {snowballs}/{INITIAL_SNOWBALL_COUNT}
                            </span>
                        </BaseButton>
                    )}
                </div>
            </div>
        </NativeTextTree>
    );
};
