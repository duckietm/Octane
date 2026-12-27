import type { CSSProperties, FC } from 'react';
import { type INickIconItem, type IPrefixItem, localizeWithFallback, type PrefixFontOption } from '../../api';
import { GetNickIconUrl } from '../../assets/images/user_custom/nick_icons';
import { UserIdentityView } from '../../common';
import { BaseButton } from '../../common/BaseButton';
import { DraggableWindow } from '../../common/draggable-window';
import { HandheldCenterCard } from '../../common/handheld/HandheldCenterCard';
import { HandheldSheetFrame } from '../../common/handheld/HandheldSheetFrame';
import { LazyEmojiPicker } from '../../common/LazyEmojiPicker';
import { LayoutCurrencyIcon } from '../../common/layout/LayoutCurrencyIcon';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Select } from '../../common/Select';
import { ToggleButton } from '../../common/ToggleButton';

export type HandheldCustomizeTab = 'icons' | 'prefix' | 'settings';
export type HandheldCustomizePrefixSubTab = 'library' | 'custom';

/** A prefix of the library: the shop's presets merged with what the user owns, and their own custom prefixes. */
export interface HandheldCustomizePrefixItem extends IPrefixItem {
    points: number;
    pointsType: number;
    owned: boolean;
    ownedPrefixId: number;
}

interface PrefixEffectOption {
    id: string;
    label: string;
    icon: string;
    tier: string;
}

/** What the custom-prefix form shows and costs; the desktop view works it all out. */
export interface HandheldCustomPrefixForm {
    text: string;
    maxLength: number;
    color: string;
    icon: string;
    effect: string;
    font: string;
    presetColors: readonly string[];
    basicEffects: readonly PrefixEffectOption[];
    premiumEffects: readonly PrefixEffectOption[];
    basicFonts: readonly PrefixFontOption[];
    premiumFonts: readonly PrefixFontOption[];
    selectedEffect: PrefixEffectOption;
    selectedFont: PrefixFontOption;
    fontStyle: CSSProperties;
    previewStyle: CSSProperties;
    totalCredits: number;
    totalPoints: number;
    pointsType: number;
    fontPointsType: number;
    fontPricePoints: number;
    isValid: boolean;
}

/** The identity the live preview at the top shows. */
export interface HandheldCustomizePreview {
    nickIcon: string;
    prefixText: string;
    prefixColor: string;
    prefixIcon: string;
    prefixEffect: string;
    prefixFont: string;
}

export interface HandheldCustomizeNickIconViewProps {
    activeTab: HandheldCustomizeTab;
    prefixSubTab: HandheldCustomizePrefixSubTab;
    isLoading: boolean;
    purchaseError: string;
    displayOrder: string;
    orderLabels: Readonly<Record<string, string>>;
    preview: HandheldCustomizePreview;
    /** The active nick icon's key, shown in front of every prefix in the library. */
    activeIconKey: string;
    icons: readonly INickIconItem[];
    prefixes: readonly HandheldCustomizePrefixItem[];
    custom: HandheldCustomPrefixForm;
    emojiOpen: boolean;
    ownershipLabel: (owned: boolean, active: boolean) => string;
    actionLabel: (owned: boolean, active: boolean) => string;
    onTab: (tab: HandheldCustomizeTab) => void;
    onPrefixSubTab: (tab: HandheldCustomizePrefixSubTab) => void;
    onIconAction: (item: INickIconItem) => void;
    onPrefixAction: (item: HandheldCustomizePrefixItem) => void;
    onCustomText: (text: string) => void;
    onCustomColor: (color: string) => void;
    onCustomIcon: (icon: string) => void;
    onCustomEffect: (effect: string) => void;
    onCustomFont: (font: string) => void;
    onEmojiOpen: (open: boolean) => void;
    onBuyCustom: () => void;
    onDisplayOrder: (order: string) => void;
    onRefresh: () => void;
    onClose: () => void;
}

const Price: FC<{ points: number; pointsType: number }> = ({ points, pointsType }) => (
    <span className="octane-handheld-customize__price">
        <LayoutCurrencyIcon type={pointsType} />
        {points}
    </span>
);

const ActiveMark: FC = () => <span className="octane-handheld-customize__active">{localizeWithFallback('octane.customize.active', 'Active')}</span>;

/**
 * The bubble identity customiser on a phone (HandheldPlayerWidgets.css): a sheet in the Octane handheld look with the
 * live preview on top and the desktop's three tabs as pills. Icons and library prefixes are cards with their price and
 * one 44 px action (buy / activate / deactivate); the custom prefix is a form of 16 px fields, 44 px colour swatches and
 * drop-downs with its price and Buy in a bar at the bottom; the display orders are 48 px rows. The emoji picker opens as
 * a centred card. CustomizeNickIconView keeps every state, the link tracker and the packets.
 */
export const HandheldCustomizeNickIconView: FC<HandheldCustomizeNickIconViewProps> = (props) => {
    const { activeTab, prefixSubTab, isLoading, purchaseError, displayOrder, orderLabels, preview, activeIconKey, icons, prefixes, custom, emojiOpen } = props;
    const { ownershipLabel, actionLabel, onTab, onPrefixSubTab, onIconAction, onPrefixAction, onCustomText, onCustomColor, onCustomIcon } = props;
    const { onCustomEffect, onCustomFont, onEmojiOpen, onBuyCustom, onDisplayOrder, onRefresh, onClose } = props;
    const title = localizeWithFallback('octane.customize.customize_bubble_identity', 'Customize Bubble Identity');
    const refreshLabel = localizeWithFallback('octane.customize.refresh', 'Refresh');
    const customLabel = localizeWithFallback('octane.customize.custom', 'Custom');
    const showBuyBar = activeTab === 'prefix' && prefixSubTab === 'custom';

    return (
        <NativeTextTree>
            <DraggableWindow handheldSheet uniqueKey="customize-nick-icons">
                <HandheldSheetFrame
                    activeTab={activeTab}
                    className="octane-handheld-customize"
                    icon="icon-me-profile"
                    tabs={[
                        { id: 'icons', label: localizeWithFallback('octane.customize.icons', 'Icons') },
                        { id: 'prefix', label: localizeWithFallback('octane.customize.prefix', 'Prefix') },
                        { id: 'settings', label: localizeWithFallback('octane.customize.settings', 'Settings') }
                    ]}
                    tabsLabel={title}
                    title={title}
                    onClose={onClose}
                    onTab={(id) => onTab(id as HandheldCustomizeTab)}
                >
                    <div className="octane-handheld-customize__scroll" data-testid="handheld-customize">
                        <section className="octane-handheld-customize__preview">
                            <h3 className="octane-handheld-customize__section-title">
                                {localizeWithFallback('octane.customize.live_preview', 'Live preview')}
                            </h3>
                            <div className="octane-handheld-customize__stage">
                                <UserIdentityView
                                    displayOrder={displayOrder}
                                    nickIcon={preview.nickIcon}
                                    prefixColor={preview.prefixColor}
                                    prefixEffect={preview.prefixEffect}
                                    prefixFont={preview.prefixFont}
                                    prefixIcon={preview.prefixIcon}
                                    prefixText={preview.prefixText}
                                    username="Username"
                                />
                            </div>
                        </section>

                        {!!purchaseError && (
                            <div className="octane-handheld-customize__error" role="alert">
                                {purchaseError}
                            </div>
                        )}

                        {activeTab === 'icons' && (
                            <>
                                <p className="octane-handheld-customize__hint">
                                    {localizeWithFallback('octane.customize.choose_the_icon_shown_in_your', 'Choose the icon shown in your bubble identity.')}
                                </p>
                                <div className="octane-handheld-customize__grid">
                                    {icons.map((item) => {
                                        const iconUrl = GetNickIconUrl(item.iconKey);

                                        return (
                                            <div key={item.iconKey} className="octane-handheld-customize__card is-icon" data-active={item.active || undefined}>
                                                {item.active && <ActiveMark />}
                                                <div className="octane-handheld-customize__icon">{iconUrl && <img alt={item.iconKey} src={iconUrl} />}</div>
                                                <span className="octane-handheld-customize__name">{item.displayName || `Icon #${item.iconKey}`}</span>
                                                <span className="octane-handheld-customize__status">{ownershipLabel(item.owned, item.active)}</span>
                                                <Price points={item.points} pointsType={item.pointsType} />
                                                <BaseButton
                                                    aria-label={`${actionLabel(item.owned, item.active)}: ${item.displayName || `Icon #${item.iconKey}`}`}
                                                    className={`octane-handheld-customize__action${item.owned ? '' : ' is-primary'}`}
                                                    disabled={isLoading}
                                                    onClick={() => onIconAction(item)}
                                                >
                                                    {actionLabel(item.owned, item.active)}
                                                </BaseButton>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        {activeTab === 'prefix' && (
                            <>
                                <fieldset
                                    aria-label={localizeWithFallback('octane.customize.prefix', 'Prefix')}
                                    className="octane-handheld-rx__chips min-w-auto"
                                >
                                    <ToggleButton
                                        className="octane-handheld-rx__chip"
                                        pressed={prefixSubTab === 'library'}
                                        onClick={() => onPrefixSubTab('library')}
                                    >
                                        {localizeWithFallback('octane.customize.library', 'Library')}
                                    </ToggleButton>
                                    <ToggleButton
                                        className="octane-handheld-rx__chip"
                                        pressed={prefixSubTab === 'custom'}
                                        onClick={() => onPrefixSubTab('custom')}
                                    >
                                        {customLabel}
                                    </ToggleButton>
                                </fieldset>

                                {prefixSubTab === 'library' && (
                                    <>
                                        <p className="octane-handheld-customize__hint">
                                            {localizeWithFallback(
                                                'octane.customize.choose_a_preset_or_custom_prefix',
                                                'Choose a preset or custom prefix for your bubble identity.'
                                            )}
                                        </p>
                                        <div className="octane-handheld-customize__list">
                                            {prefixes.map((item) => {
                                                const name = `${item.displayName || item.text}${item.isCustom ? ` - ${customLabel}` : ''}`;

                                                return (
                                                    <div
                                                        key={`${item.catalogPrefixId || 'custom'}-${item.ownedPrefixId || item.id}`}
                                                        className="octane-handheld-customize__card is-prefix"
                                                        data-active={item.active || undefined}
                                                    >
                                                        {item.active && <ActiveMark />}
                                                        <div className="octane-handheld-customize__identity">
                                                            <UserIdentityView
                                                                displayOrder={displayOrder}
                                                                nickIcon={activeIconKey}
                                                                prefixColor={item.color}
                                                                prefixEffect={item.effect}
                                                                prefixFont={item.font || ''}
                                                                prefixIcon={item.icon}
                                                                prefixText={item.text}
                                                                username="Username"
                                                            />
                                                        </div>
                                                        <div className="octane-handheld-customize__row">
                                                            <div className="octane-handheld-customize__facts">
                                                                <span className="octane-handheld-customize__name">{name}</span>
                                                                <span className="octane-handheld-customize__status">
                                                                    {ownershipLabel(item.owned, item.active)} ·{' '}
                                                                    <Price points={item.points} pointsType={item.pointsType} />
                                                                </span>
                                                            </div>
                                                            <BaseButton
                                                                aria-label={`${actionLabel(item.owned, item.active)}: ${name}`}
                                                                className={`octane-handheld-customize__action is-inline${item.owned ? '' : ' is-primary'}`}
                                                                disabled={isLoading}
                                                                onClick={() => onPrefixAction(item)}
                                                            >
                                                                {actionLabel(item.owned, item.active)}
                                                            </BaseButton>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </>
                                )}

                                {prefixSubTab === 'custom' && (
                                    <section className="octane-handheld-customize__form">
                                        <div className="octane-handheld-customize__form-head">
                                            <h3 className="octane-handheld-customize__section-title">
                                                {localizeWithFallback('octane.customize.custom_prefix', 'Custom prefix')}
                                            </h3>
                                            <BaseButton className="octane-handheld-rx__chip is-tool" disabled={isLoading} onClick={onRefresh}>
                                                {refreshLabel}
                                            </BaseButton>
                                        </div>
                                        <div className="octane-handheld-customize__field">
                                            <input
                                                aria-label={localizeWithFallback('octane.customize.enter_your_prefix', 'Enter your prefix')}
                                                className="octane-handheld-rx__input"
                                                enterKeyHint="done"
                                                maxLength={custom.maxLength}
                                                placeholder={localizeWithFallback('octane.customize.enter_your_prefix', 'Enter your prefix')}
                                                type="text"
                                                value={custom.text}
                                                onChange={(event) => onCustomText(event.target.value)}
                                            />
                                            <span className="octane-handheld-customize__count">
                                                {custom.text.length}/{custom.maxLength}
                                            </span>
                                        </div>
                                        <div className="octane-handheld-customize__field">
                                            <BaseButton className="octane-handheld-customize__emoji" onClick={() => onEmojiOpen(true)}>
                                                {custom.icon || localizeWithFallback('widgets.chatinput.emoji', 'Emoji')}
                                            </BaseButton>
                                            {!!custom.icon && (
                                                <BaseButton className="octane-handheld-rx__chip is-tool" onClick={() => onCustomIcon('')}>
                                                    {localizeWithFallback('octane.customize.clear', 'Clear')}
                                                </BaseButton>
                                            )}
                                        </div>
                                        <div className="octane-handheld-customize__group">
                                            <p className="octane-handheld-customize__hint">
                                                {localizeWithFallback(
                                                    'octane.customize.safe_colors_only_chosen_to_stay',
                                                    'Safe colors only, chosen to stay readable on both light and dark backgrounds.'
                                                )}
                                            </p>
                                            <div className="octane-handheld-customize__swatches">
                                                {custom.presetColors.map((color) => (
                                                    <ToggleButton
                                                        key={color}
                                                        aria-label={color}
                                                        className="octane-handheld-customize__swatch"
                                                        pressed={custom.color === color}
                                                        style={{ backgroundColor: color }}
                                                        onClick={() => onCustomColor(color)}
                                                    >
                                                        {custom.color === color ? 'ON' : ''}
                                                    </ToggleButton>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="octane-handheld-customize__group">
                                            <span className="octane-handheld-customize__label">
                                                {localizeWithFallback('octane.customize.effect', 'Effect')}
                                            </span>
                                            <Select
                                                aria-label={localizeWithFallback('octane.customize.effect', 'Effect')}
                                                className="octane-handheld-rx__select"
                                                value={custom.effect}
                                                onChange={(event) => onCustomEffect(event.target.value)}
                                            >
                                                <optgroup label={localizeWithFallback('octane.customize.basic', 'Basic')}>
                                                    {custom.basicEffects.map((effect) => (
                                                        <option key={effect.id || 'none'} value={effect.id}>
                                                            {effect.label}
                                                        </option>
                                                    ))}
                                                </optgroup>
                                                <optgroup label={localizeWithFallback('octane.customize.premium', 'Premium')}>
                                                    {custom.premiumEffects.map((effect) => (
                                                        <option key={effect.id} value={effect.id}>
                                                            {effect.label}
                                                        </option>
                                                    ))}
                                                </optgroup>
                                            </Select>
                                            <span className="octane-handheld-customize__option">
                                                {custom.selectedEffect.icon} {custom.selectedEffect.label}
                                                <span className="octane-handheld-customize__tier">{custom.selectedEffect.tier}</span>
                                            </span>
                                        </div>
                                        <div className="octane-handheld-customize__group">
                                            <span className="octane-handheld-customize__label">{localizeWithFallback('octane.customize.font', 'Font')}</span>
                                            <Select
                                                aria-label={localizeWithFallback('octane.customize.font', 'Font')}
                                                className="octane-handheld-rx__select"
                                                value={custom.font}
                                                onChange={(event) => onCustomFont(event.target.value)}
                                            >
                                                <optgroup label={localizeWithFallback('octane.customize.basic', 'Basic')}>
                                                    {custom.basicFonts.map((font) => (
                                                        <option key={font.id || 'default'} value={font.id}>
                                                            {font.label}
                                                        </option>
                                                    ))}
                                                </optgroup>
                                                <optgroup label={localizeWithFallback('octane.customize.premium', 'Premium')}>
                                                    {custom.premiumFonts.map((font) => (
                                                        <option key={font.id} value={font.id}>
                                                            {font.label}
                                                        </option>
                                                    ))}
                                                </optgroup>
                                            </Select>
                                            <span className="octane-handheld-customize__option">
                                                <span className="customize-nick-icon-window__font-sample" style={custom.fontStyle}>
                                                    {custom.selectedFont.label}
                                                </span>
                                                <span className="octane-handheld-customize__tier">{custom.selectedFont.tier}</span>
                                            </span>
                                            {!!custom.font && (
                                                <p className="octane-handheld-customize__hint">
                                                    {localizeWithFallback(
                                                        'octane.customize.premium_fonts_add_an_extra_price',
                                                        'Premium fonts add an extra price on top of the custom prefix.'
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                        <div className="octane-handheld-customize__stage" style={custom.previewStyle}>
                                            <UserIdentityView
                                                displayOrder={displayOrder}
                                                nickIcon={activeIconKey}
                                                prefixColor={custom.color}
                                                prefixEffect={custom.effect}
                                                prefixFont={custom.font}
                                                prefixIcon={custom.icon}
                                                prefixText={custom.text || 'Preview'}
                                                username="Username"
                                            />
                                        </div>
                                    </section>
                                )}
                            </>
                        )}

                        {activeTab === 'settings' && (
                            <>
                                <section className="octane-handheld-customize__group">
                                    <h3 className="octane-handheld-customize__section-title">
                                        {localizeWithFallback('octane.customize.display_order', 'Display order')}
                                    </h3>
                                    <div className="octane-handheld-customize__orders">
                                        {Object.entries(orderLabels).map(([key, label]) => (
                                            <ToggleButton
                                                key={key}
                                                className="octane-handheld-customize__order"
                                                disabled={isLoading && displayOrder === key}
                                                pressed={displayOrder === key}
                                                onClick={() => onDisplayOrder(key)}
                                            >
                                                {label}
                                            </ToggleButton>
                                        ))}
                                    </div>
                                </section>
                                <section className="octane-handheld-customize__group">
                                    <div className="octane-handheld-customize__form-head">
                                        <h3 className="octane-handheld-customize__section-title">
                                            {localizeWithFallback('octane.customize.refresh_data', 'Refresh data')}
                                        </h3>
                                        <BaseButton className="octane-handheld-rx__chip is-tool" disabled={isLoading} onClick={onRefresh}>
                                            {refreshLabel}
                                        </BaseButton>
                                    </div>
                                    <p className="octane-handheld-customize__hint">
                                        {localizeWithFallback(
                                            'octane.customize.use_this_tab_to_control_how',
                                            'Use this tab to control how your icon, prefix and username are ordered in bubbles, profile and infostand.'
                                        )}
                                    </p>
                                </section>
                            </>
                        )}
                    </div>

                    {showBuyBar && (
                        <div className="octane-handheld-customize__bar">
                            <span className="octane-handheld-customize__total">
                                {custom.totalCredits > 0 && <span>{custom.totalCredits} credits</span>}
                                {custom.totalPoints > 0 && <Price points={custom.totalPoints} pointsType={custom.pointsType} />}
                                {!!custom.font && custom.fontPointsType !== custom.pointsType && custom.fontPricePoints > 0 && (
                                    <Price points={custom.fontPricePoints} pointsType={custom.fontPointsType} />
                                )}
                            </span>
                            <BaseButton className="octane-handheld-rx__button is-primary" disabled={!custom.isValid || isLoading} onClick={onBuyCustom}>
                                {localizeWithFallback('octane.customize.buy_custom_prefix', 'Buy custom prefix')}
                            </BaseButton>
                        </div>
                    )}
                </HandheldSheetFrame>
            </DraggableWindow>
            {emojiOpen && (
                <HandheldCenterCard
                    className="octane-handheld-customize-emoji"
                    testId="handheld-customize-emoji"
                    title={localizeWithFallback('widgets.chatinput.emoji', 'Emoji')}
                    onClose={() => onEmojiOpen(false)}
                >
                    <LazyEmojiPicker
                        locale="en"
                        onEmojiSelect={(emoji: { native: string }) => {
                            onCustomIcon(emoji.native);
                            onEmojiOpen(false);
                        }}
                        perLine={7}
                        theme="light"
                    />
                </HandheldCenterCard>
            )}
        </NativeTextTree>
    );
};
