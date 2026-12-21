import type { FC, ReactNode } from 'react';
import { LocalizeText } from '../../../../../api';
import { BaseButton } from '../../../../../common/BaseButton';
import { LayoutLoadingSpinnerView } from '../../../../../common/layout/LayoutLoadingSpinnerView';
import { NativeTextTree } from '../../../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../../../common/ToggleButton';
import { HandheldFurniButton, HandheldFurniSheet, type HandheldFurniTone } from './HandheldFurniWidgetParts';

export interface HandheldCraftingTile {
    key: string | number;
    name: string;
    iconUrl: string;
}

export interface HandheldCraftingIngredientTile extends HandheldCraftingTile {
    /** How many the player still has outside the mixer. */
    available: number;
    canAdd: boolean;
}

export interface HandheldCraftingNeededTile {
    key: string;
    iconUrl: string;
    /** The player does not have this one. */
    missing: boolean;
}

/** The main button as the desktop decides it: its text, whether it acts, its colour, and the spinner while crafting. */
export interface HandheldCraftingAction {
    label: string;
    disabled: boolean;
    tone: HandheldFurniTone;
    busy: boolean;
    onClick: () => void;
}

export interface HandheldCraftingViewProps {
    recipes: HandheldCraftingTile[];
    selectedRecipe: string | null;
    ingredients: HandheldCraftingIngredientTile[];
    /** What the right-hand side of the desktop shows: the welcome text, the free mixer, or the chosen recipe. */
    work: 'start' | 'mixer' | 'recipe';
    startText: string;
    mixer: HandheldCraftingTile[];
    mixerBusy: boolean;
    mixerText: string;
    needed: HandheldCraftingNeededTile[];
    result: { name: string; iconUrl: string } | null;
    action: HandheldCraftingAction | null;
    onSelectRecipe: (name: string) => void;
    onAdd: (name: string) => void;
    onRemove: (key: string | number) => void;
    onClose: () => void;
}

const Section: FC<{ title: string; children: ReactNode; className?: string }> = ({ title, children, className = '' }) => (
    <section className={`octane-handheld-fw-craft__section ${className}`.trim()}>
        <h3 className="octane-handheld-fw-sheet__heading">{title}</h3>
        {children}
    </section>
);

/**
 * The crafting table on a phone: a sheet with the recipes and the player's ingredients as grids of finger-sized tiles
 * (a tap picks a recipe, or lays one ingredient in the free mixer), the work card under them (beside them on its side)
 * with the mixer, or the recipe's ingredients and result, and the craft button in the bar at the bottom. Every rule
 * (owner, enough ingredients, confirming) is the desktop's, handed in ready.
 */
export const HandheldCraftingView: FC<HandheldCraftingViewProps> = ({
    recipes,
    selectedRecipe,
    ingredients,
    work,
    startText,
    mixer,
    mixerBusy,
    mixerText,
    needed,
    result,
    action,
    onSelectRecipe,
    onAdd,
    onRemove,
    onClose
}) => (
    <NativeTextTree>
        <HandheldFurniSheet
            bar={
                action && (
                    <HandheldFurniButton aria-busy={action.busy || undefined} disabled={action.disabled} tone={action.tone} onClick={action.onClick}>
                        {action.busy ? <LayoutLoadingSpinnerView /> : action.label}
                    </HandheldFurniButton>
                )
            }
            icon="icon-inventory"
            sheet="crafting"
            title={LocalizeText('crafting.title')}
            uniqueKey="crafting"
            onClose={onClose}
        >
            <div className="octane-handheld-fw-craft">
                <div className="octane-handheld-fw-craft__lists">
                    <Section title={LocalizeText('crafting.title.products')}>
                        <div className="octane-handheld-fw-craft__grid">
                            {recipes.map((recipe) => (
                                <ToggleButton
                                    key={recipe.key}
                                    aria-label={recipe.name}
                                    className="octane-handheld-fw-craft__tile"
                                    pressed={selectedRecipe === recipe.key}
                                    onPressedChange={() => onSelectRecipe(String(recipe.key))}
                                >
                                    <img alt="" draggable={false} src={recipe.iconUrl} />
                                </ToggleButton>
                            ))}
                        </div>
                    </Section>
                    <Section title={LocalizeText('crafting.title.mixer')}>
                        <div className="octane-handheld-fw-craft__grid">
                            {ingredients.map((ingredient) => (
                                <BaseButton
                                    key={ingredient.key}
                                    aria-label={ingredient.name}
                                    className="octane-handheld-fw-craft__tile"
                                    data-empty={ingredient.available <= 0 || undefined}
                                    disabled={!ingredient.canAdd}
                                    onClick={() => onAdd(ingredient.name)}
                                >
                                    <img alt="" draggable={false} src={ingredient.iconUrl} />
                                    <span className="octane-handheld-fw-craft__count">{ingredient.available}</span>
                                </BaseButton>
                            ))}
                        </div>
                    </Section>
                </div>
                <div className="octane-handheld-fw-craft__work">
                    {work === 'start' && <p className="octane-handheld-fw-sheet__text is-centred">{startText}</p>}
                    {work === 'mixer' && (
                        <Section className="is-card" title={LocalizeText('crafting.title.mixer')}>
                            <div className="octane-handheld-fw-craft__grid">
                                {mixer.map((item) => (
                                    <BaseButton
                                        key={item.key}
                                        aria-label={item.name}
                                        className="octane-handheld-fw-craft__tile"
                                        disabled={mixerBusy}
                                        onClick={() => onRemove(item.key)}
                                    >
                                        <img alt="" draggable={false} src={item.iconUrl} />
                                    </BaseButton>
                                ))}
                            </div>
                            {mixerText && <p className="octane-handheld-fw-sheet__text is-centred">{mixerText}</p>}
                        </Section>
                    )}
                    {work === 'recipe' && (
                        <>
                            <Section className="is-card" title={LocalizeText('crafting.current_recipe')}>
                                <div className="octane-handheld-fw-craft__grid">
                                    {needed.map((tile) => (
                                        <span key={tile.key} className="octane-handheld-fw-craft__tile is-static" data-empty={tile.missing || undefined}>
                                            <img alt="" draggable={false} src={tile.iconUrl} />
                                        </span>
                                    ))}
                                </div>
                            </Section>
                            {result && (
                                <Section className="is-card is-result" title={LocalizeText('crafting.result')}>
                                    <div className="octane-handheld-fw-craft__result">
                                        <img alt="" draggable={false} src={result.iconUrl} />
                                        <span className="octane-handheld-fw-craft__result-name">{result.name}</span>
                                    </div>
                                </Section>
                            )}
                        </>
                    )}
                </div>
            </div>
        </HandheldFurniSheet>
    </NativeTextTree>
);
