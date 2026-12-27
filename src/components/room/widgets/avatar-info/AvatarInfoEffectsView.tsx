import { type FC, useEffect, useState } from 'react';
import { AVATAR_EDITOR_NO_EFFECT, getAvatarEffectIconUrl, getAvatarEffectTimeLeftText, localizeWithFallback } from '../../../../api';
import pauseIcon from '../../../../assets/images/avatar-effects/pause.png';
import playIcon from '../../../../assets/images/avatar-effects/play.png';
import { BaseButton } from '../../../../common/BaseButton';
import { DraggableWindow, DraggableWindowPosition } from '../../../../common/draggable-window';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../common/ToggleButton';
import { type OwnedAvatarEffect, useAvatarEffects } from '../../../../hooks';
import { effectSecondsLeft } from '../../../../hooks/avatar-effects/useAvatarEffects';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldFurniToolPanel } from '../furniture/handheld/HandheldFurniWidgetParts';

/** The seconds an effect still runs, counted down once a second while it runs. */
const useEffectSecondsLeft = (effect: OwnedAvatarEffect): number => {
    const [secondsLeft, setSecondsLeft] = useState(() => effectSecondsLeft(effect));

    useEffect(() => {
        setSecondsLeft(effectSecondsLeft(effect));

        if (effect.isPermanent || effectSecondsLeft(effect) <= 0) return;

        const interval = window.setInterval(() => setSecondsLeft(effectSecondsLeft(effect)), 1000);

        return () => window.clearInterval(interval);
    }, [effect]);

    return secondsLeft;
};

/** AIR EffectView.setTimeLeft: whole days above a day, else the clock. A permanent effect has no time to count. */
const timeLeftText = (secondsLeft: number, isPermanent: boolean): string => {
    if (isPermanent) return localizeWithFallback('avatareditor.effects.active.permanent', 'Permanent');

    const { parameter = '', value = '' } = getAvatarEffectTimeLeftText(secondsLeft, false);

    return parameter === 'days_left'
        ? localizeWithFallback('widgets.memenu.effects.active.daysleft', `${value} days left`, [parameter], [value])
        : localizeWithFallback('widgets.memenu.effects.active.timeleft', `Time left: ${value}`, [parameter], [value]);
};

interface AvatarEffectRowProps {
    effect: OwnedAvatarEffect;
    inUse: boolean;
    onSelect: (type: number) => void;
}

/**
 * One owned effect (AIR EffectView): a stack that is not running has an "Activate" button; one that is running is a
 * button itself, which puts the effect on or takes it off again without stopping its time.
 */
const AvatarEffectRow: FC<AvatarEffectRowProps> = ({ effect, inUse, onSelect }) => {
    const secondsLeft = useEffectSecondsLeft(effect);
    const isActive = effect.isPermanent || secondsLeft > 0;
    const name = localizeWithFallback(`fx_${effect.type}`, `fx_${effect.type}`);
    const iconUrl = getAvatarEffectIconUrl(effect.type);
    const left = effect.isPermanent || effect.duration <= 0 ? 100 : Math.min(100, (secondsLeft / effect.duration) * 100);

    const picture = (
        <span className="octane-avatar-effect__icon">
            {iconUrl && <img alt="" draggable={false} src={iconUrl} />}
            {isActive && <img alt="" className="octane-avatar-effect__hilite" draggable={false} src={inUse ? pauseIcon : playIcon} />}
            {effect.inactiveCount > 1 && <span className="octane-avatar-effect__amount">{effect.inactiveCount}</span>}
        </span>
    );

    if (!isActive) {
        return (
            <NativeTextTree>
                <div className="octane-avatar-effect">
                    {picture}
                    <span className="octane-avatar-effect__copy">
                        <span className="octane-avatar-effect__name">{name}</span>
                        <BaseButton
                            aria-label={`${localizeWithFallback('widgets.memenu.effects.activate', 'Activate')}: ${name}`}
                            className="octane-avatar-effect__activate"
                            onClick={() => onSelect(effect.type)}
                        >
                            {localizeWithFallback('widgets.memenu.effects.activate', 'Activate')}
                        </BaseButton>
                    </span>
                </div>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <ToggleButton
                aria-label={name}
                className="octane-avatar-effect is-active"
                pressed={inUse}
                onClick={() => onSelect(inUse ? AVATAR_EDITOR_NO_EFFECT : effect.type)}
            >
                {picture}
                <span className="octane-avatar-effect__copy">
                    <span className="octane-avatar-effect__name">{name}</span>
                    <span className="octane-avatar-effect__time">
                        <span className="octane-avatar-effect__bar" style={{ width: `${left}%` }} />
                        <span className="octane-avatar-effect__left">{timeLeftText(secondsLeft, effect.isPermanent)}</span>
                    </span>
                </span>
            </ToggleButton>
        </NativeTextTree>
    );
};

/**
 * The effects of the own avatar's menu (AIR EffectsWidget): every owned effect with its time left, to activate, put on
 * and take off while standing in the room. A small window on the desktop, a low glass panel on a phone.
 */
export const AvatarInfoEffectsView: FC<{ onClose: () => void }> = ({ onClose }) => {
    const { effects = [], activeEffectType = 0, activateEffect = null } = useAvatarEffects();
    const isHandheld = useIsHandheld();
    const title = localizeWithFallback('widget.memenu.effects', 'Effects');

    const list = effects.length ? (
        <div className="octane-avatar-effects__list">
            {effects.map((effect) => (
                <AvatarEffectRow key={effect.type} effect={effect} inUse={effect.type === activeEffectType} onSelect={(type) => activateEffect?.(type)} />
            ))}
        </div>
    ) : (
        <p className="octane-avatar-effects__none">
            {localizeWithFallback('widget.memenu.effects.info', 'No active effects. Activate or buy effects in the shop.')}
        </p>
    );

    if (isHandheld) {
        return (
            <NativeTextTree>
                <HandheldFurniToolPanel title={title} tool="effects" onClose={onClose}>
                    {list}
                </HandheldFurniToolPanel>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <DraggableWindow offsetLeft={80} offsetTop={160} uniqueKey="avatar-effects" windowPosition={DraggableWindowPosition.TOP_LEFT}>
                <section aria-label={title} className="octane-avatar-effects">
                    <header className="octane-avatar-effects__header drag-handler">
                        <span className="octane-avatar-effects__title">{title}</span>
                        <BaseButton
                            aria-label={localizeWithFallback('generic.close', 'Close')}
                            className="octane-avatar-effects__close"
                            onMouseDown={(event) => event.stopPropagation()}
                            onClick={onClose}
                        />
                    </header>
                    {list}
                </section>
            </DraggableWindow>
        </NativeTextTree>
    );
};
