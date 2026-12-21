import { type FC, useEffect, useState } from 'react';
import {
    AVATAR_EDITOR_NO_EFFECT,
    CreateLinkEvent,
    GetConfigurationValue,
    getAvatarEffectIconUrl,
    getAvatarEffectTimeLeftText,
    LocalizeText,
    localizeWithFallback
} from '../../api';
import effectsFxSrc from '../../assets/images/avatareditor/air/effects-fx.png';
import removeSelectionSrc from '../../assets/images/avatareditor/air/remove-selection.png';
import { BaseButton } from '../../common/BaseButton';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { ClassicScrollAreaView } from '../../common/scroll-area/ClassicScrollAreaView';
import { ToggleButton } from '../../common/ToggleButton';
import { Hint } from '../../common/Tooltip';
import { type OwnedAvatarEffect, useAvatarEffects } from '../../hooks';
import { effectSecondsLeft } from '../../hooks/avatar-effects/useAvatarEffects';
import { useIsHandheld } from '../../hooks/handheld/useHandheldLayout';

const isEffectRunning = (effect: OwnedAvatarEffect) => effect.isPermanent || effectSecondsLeft(effect) > 0;

/** How much of a tile's duration bar is left, from the effect's real end time. */
const effectLeftPercent = (effect: OwnedAvatarEffect) =>
    effect.isPermanent || effect.duration <= 0 ? 100 : Math.min(100, (effectSecondsLeft(effect) / effect.duration) * 100);

const EffectTimeLeft: FC<{ effect: OwnedAvatarEffect }> = ({ effect }) => {
    // Counted from the effect's end time: a tab opened again later shows the real time left.
    const [secondsLeft, setSecondsLeft] = useState(() => effectSecondsLeft(effect));

    useEffect(() => {
        if (effect.isPermanent) return;

        setSecondsLeft(effectSecondsLeft(effect));

        const interval = setInterval(() => setSecondsLeft(effectSecondsLeft(effect)), 1000);

        return () => clearInterval(interval);
    }, [effect]);

    const text = getAvatarEffectTimeLeftText(secondsLeft, effect.isPermanent);
    const progress = effect.isPermanent || effect.duration <= 0 ? 1 : Math.min(1, secondsLeft / effect.duration);
    const isHandheld = useIsHandheld();

    return (
        <NativeTextTree>
            <div className={isHandheld ? 'octane-handheld-looks__effect-time' : 'octane-avatar-editor-effect-time'}>
                <div
                    className={isHandheld ? 'octane-handheld-looks__effect-time-bar' : 'octane-avatar-editor-effect-time-bar'}
                    style={{ width: `${progress * 100}%` }}
                />
                <span>{text.parameter ? LocalizeText(text.key, [text.parameter], [text.value]) : LocalizeText(text.key)}</span>
            </div>
        </NativeTextTree>
    );
};

/** The shop page of the effects tab: the stock catalogue's Clothing > Effects. */
const EFFECTS_SHOP_PAGE = 'clothing/effects';

/* Official avatar editor effects tab (EffectsView + EffectsParamView): a "remove" item, then the
   owned effects; picking one previews it and saving the look puts it on. */
export const AvatarEditorEffectsView: FC<{
    selectedType: number;
    onSelect: (type: number) => void;
}> = (props) => {
    const { selectedType = AVATAR_EDITOR_NO_EFFECT, onSelect = null } = props;
    const { effects = [] } = useAvatarEffects();
    // AIR EffectsParamView opens this page; by default the Effects page under Clothing (a path, as Wired has an Effects page too).
    const shopPage = GetConfigurationValue<string>('avatareditor.effects.buy.button.catalog.page.name', EFFECTS_SHOP_PAGE) || EFFECTS_SHOP_PAGE;
    const selectedEffect = effects.find((effect) => effect.type === selectedType) ?? null;
    // Phone layout: the same effects as finger-sized tiles, with the chosen one's details under them (HandheldLooks.css).
    const isHandheld = useIsHandheld();

    if (isHandheld) {
        const effectName = (type: number) => localizeWithFallback(`fx_${type}`, `fx_${type}`);

        return (
            <NativeTextTree>
                <div className="octane-handheld-looks__gallery">
                    {!effects.length ? (
                        <div className="octane-handheld-looks__note">
                            <b>{LocalizeText('avatar.editor.content.title')}</b>
                            <span>{LocalizeText('avatar.editor.content.notification')}</span>
                        </div>
                    ) : (
                        <div className="octane-handheld-looks__effects">
                            <ToggleButton
                                aria-label={localizeWithFallback('octane.handheld.looks.no_effect', 'No effect')}
                                className="octane-handheld-looks__effect"
                                pressed={selectedType <= 0}
                                onClick={() => onSelect(AVATAR_EDITOR_NO_EFFECT)}
                            >
                                <img alt="" src={removeSelectionSrc} draggable={false} />
                            </ToggleButton>
                            {effects.map((effect) => {
                                const iconUrl = getAvatarEffectIconUrl(effect.type);

                                return (
                                    <ToggleButton
                                        key={effect.type}
                                        aria-label={effectName(effect.type)}
                                        className="octane-handheld-looks__effect"
                                        pressed={effect.type === selectedType}
                                        onClick={() => onSelect(effect.type)}
                                    >
                                        {iconUrl && <img alt="" src={iconUrl} draggable={false} />}
                                        {effect.inactiveCount > 1 && <span className="octane-handheld-looks__effect-amount">{effect.inactiveCount}</span>}
                                        {isEffectRunning(effect) && (
                                            <span className="octane-handheld-looks__effect-left">
                                                <span
                                                    style={{
                                                        width: `${effectLeftPercent(effect)}%`
                                                    }}
                                                />
                                            </span>
                                        )}
                                    </ToggleButton>
                                );
                            })}
                        </div>
                    )}
                    <div className="octane-handheld-looks__effect-bar">
                        <div className="octane-handheld-looks__effect-copy">
                            {selectedEffect && (
                                <>
                                    <b>{effectName(selectedEffect.type)}</b>
                                    {isEffectRunning(selectedEffect) ? (
                                        <EffectTimeLeft key={selectedEffect.type} effect={selectedEffect} />
                                    ) : (
                                        <span>{LocalizeText('avatareditor.save.to.activate')}</span>
                                    )}
                                </>
                            )}
                        </div>
                        {shopPage && (
                            <BaseButton className="octane-handheld-looks__quiet" onClick={() => CreateLinkEvent(`catalog/open/${shopPage}`)}>
                                {LocalizeText('avatareditor.effects.shop')}
                            </BaseButton>
                        )}
                    </div>
                </div>
            </NativeTextTree>
        );
    }

    return (
        <NativeTextTree>
            <div className="octane-avatar-editor-model octane-avatar-editor-effects">
                <div className="octane-avatar-editor-effects-title">
                    <img alt="" src={effectsFxSrc} draggable={false} />
                    <span>{LocalizeText('inventory.effects')}</span>
                </div>

                <div className="octane-avatar-editor-parts-grid">
                    {!effects.length ? (
                        <div className="octane-avatar-editor-effects-empty">
                            <b>{LocalizeText('avatar.editor.content.title')}</b>
                            <span>{LocalizeText('avatar.editor.content.notification')}</span>
                        </div>
                    ) : (
                        <ClassicScrollAreaView className="size-full">
                            <div className="octane-avatar-editor-effects-grid">
                                <BaseButton
                                    type="button"
                                    className={`avatar-parts${selectedType <= 0 ? ' part-selected' : ''}`}
                                    onClick={() => onSelect(AVATAR_EDITOR_NO_EFFECT)}
                                >
                                    <img alt="" src={removeSelectionSrc} draggable={false} />
                                </BaseButton>
                                {effects.map((effect) => {
                                    const iconUrl = getAvatarEffectIconUrl(effect.type);

                                    return (
                                        <Hint key={effect.type} content={localizeWithFallback(`fx_${effect.type}`, `fx_${effect.type}`)}>
                                            <BaseButton
                                                type="button"
                                                className={`avatar-parts octane-avatar-editor-effect-item${effect.type === selectedType ? ' part-selected' : ''}`}
                                                onClick={() => onSelect(effect.type)}
                                            >
                                                {iconUrl && <img alt="" src={iconUrl} draggable={false} />}
                                                {effect.inactiveCount > 1 && <span className="octane-avatar-editor-effect-amount">{effect.inactiveCount}</span>}
                                                {isEffectRunning(effect) && (
                                                    <span className="octane-avatar-editor-effect-duration">
                                                        <span
                                                            style={{
                                                                width: `${effectLeftPercent(effect)}%`
                                                            }}
                                                        />
                                                    </span>
                                                )}
                                            </BaseButton>
                                        </Hint>
                                    );
                                })}
                            </div>
                        </ClassicScrollAreaView>
                    )}
                </div>

                <div className="octane-avatar-editor-effects-params">
                    {selectedEffect && (
                        <>
                            <b className="octane-avatar-editor-effect-name">{localizeWithFallback(`fx_${selectedEffect.type}`, `fx_${selectedEffect.type}`)}</b>
                            {isEffectRunning(selectedEffect) ? (
                                <EffectTimeLeft key={selectedEffect.type} effect={selectedEffect} />
                            ) : (
                                <span>{LocalizeText('avatareditor.save.to.activate')}</span>
                            )}
                        </>
                    )}
                    {shopPage && (
                        <BaseButton type="button" className="octane-avatar-editor-effects-shop" onClick={() => CreateLinkEvent(`catalog/open/${shopPage}`)}>
                            {LocalizeText('avatareditor.effects.shop')}
                        </BaseButton>
                    )}
                </div>
            </div>
        </NativeTextTree>
    );
};
