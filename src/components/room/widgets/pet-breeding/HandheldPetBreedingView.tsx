import type { FC, ReactNode } from 'react';
import { localizeWithFallback } from '../../../../api/utils/localizeWithFallback';
import { LayoutPetImageView } from '../../../../common/layout/LayoutPetImageView';
import type { PlantSeedAction } from '../../../../hooks/rooms/widgets/usePlantSeedActions';
import { HandheldFurniButton, HandheldFurniCard, HandheldFurniHero } from '../furniture/handheld/HandheldFurniDialogParts';

/*
 * Breeding on a phone, as centred cards: the two parents side by side with their pictures, the chances, the baby's
 * name in a 16 px field and the buttons at the bottom; the result as a reveal. PetBreedingView and
 * MonsterPlantBreedingView keep their events and packets and hand data and the same handlers here.
 */

export interface HandheldBreedingParent {
    key: string | number;
    figure: string;
    /** Name, level (or rarity) and owner lines, already localized. */
    name: string;
    level: string;
    owner: string;
    /** A picture instead of the figure (a seed). */
    picture?: ReactNode;
    /** A line under the owner (a seed's mutation). */
    note?: string;
    /** The owner's button for a seed: place it or pick it up. */
    action?: PlantSeedAction | null;
}

/** One rarity category: its chance and the pictures of the babies in it. */
export interface HandheldBreedingChance {
    text: string;
    figures: string[];
}

/** Two parents (or two seeds) side by side. */
export const HandheldBreedingPair: FC<{ parents: HandheldBreedingParent[] }> = ({ parents }) => (
    <div className="octane-handheld-fd-breed__pair">
        {parents.map((parent) => (
            <div key={parent.key} className="octane-handheld-fd-breed__parent">
                <div className="octane-handheld-fd-breed__picture">
                    {parent.picture ?? (parent.figure ? <LayoutPetImageView direction={2} figure={parent.figure} /> : null)}
                </div>
                <span className="octane-handheld-fd-breed__name">{parent.name}</span>
                <span className="octane-handheld-fd-breed__level">{parent.level}</span>
                <span className="octane-handheld-fd-breed__owner">{parent.owner}</span>
                {parent.note && <span className="octane-handheld-fd-breed__note">{parent.note}</span>}
                {parent.action && (
                    <HandheldFurniButton disabled={parent.action.isDisabled} onClick={parent.action.run}>
                        {parent.action.label}
                    </HandheldFurniButton>
                )}
            </div>
        ))}
    </div>
);

export interface HandheldPetBreedingConfirmViewProps {
    parents: HandheldBreedingParent[];
    chances: HandheldBreedingChance[];
    babyName: string;
    maxNameLength: number;
    onBabyName: (name: string) => void;
    error: string;
    isSending: boolean;
    onCancel: () => void;
    onBreed: () => void;
}

/** Name the baby: both pets, the breeding info, the name field, "no thanks" and "let's breed". */
export const HandheldPetBreedingConfirmView: FC<HandheldPetBreedingConfirmViewProps> = (props) => {
    const { parents, chances, babyName, maxNameLength, onBabyName, error, isSending, onCancel, onBreed } = props;
    const nameLabel = localizeWithFallback('breedpets.confirmation.widget.baby.name', "BABY'S NAME");

    return (
        <HandheldFurniCard
            actions={
                <>
                    <HandheldFurniButton onClick={onCancel}>
                        {localizeWithFallback('breedpets.confirmation.widget.button.cancel', 'No thanks, maybe later!')}
                    </HandheldFurniButton>
                    <HandheldFurniButton disabled={isSending} tone="primary" onClick={onBreed}>
                        {localizeWithFallback('breedpets.confirmation.widget.button.breed', "Let's Breed")}
                    </HandheldFurniButton>
                </>
            }
            className="octane-handheld-fd-breed"
            testId="handheld-pet-breeding"
            title={localizeWithFallback('breedpets.confirmation.widget.title', 'Breeding Pets')}
            onClose={onCancel}
        >
            <p className="octane-handheld-fd__text">{localizeWithFallback('breedpets.confirmation.widget.request', 'Do you want to breed these pets?')}</p>
            <HandheldBreedingPair parents={parents} />
            {chances.length > 0 && (
                <div className="octane-handheld-fd-breed__chances">
                    <span className="octane-handheld-fd__caption">{localizeWithFallback('breedpets.confirmation.widget.breeding.info', 'BREEDING INFO')}</span>
                    {chances.map((chance, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: one line per rarity category in order, and two categories can read the same
                        <span key={index} className="octane-handheld-fd-breed__chance">
                            {chance.text}
                            {chance.figures.length > 0 && (
                                <span className="octane-handheld-fd-breed__babies">
                                    {chance.figures.map((figure) => (
                                        <LayoutPetImageView key={figure} headOnly direction={2} figure={figure} />
                                    ))}
                                </span>
                            )}
                        </span>
                    ))}
                </div>
            )}
            <label className="octane-handheld-fd-breed__field">
                <span className="octane-handheld-fd__caption">{nameLabel}</span>
                <input
                    className="octane-handheld-fd__field"
                    enterKeyHint="done"
                    maxLength={maxNameLength}
                    type="text"
                    value={babyName}
                    onChange={(event) => onBabyName(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && onBreed()}
                />
            </label>
            {error && <p className="octane-handheld-fd__text is-error">{error}</p>}
        </HandheldFurniCard>
    );
};

/** The proud owner: the baby's name big, its rarity, and the button. */
export const HandheldPetBreedingSuccessView: FC<{ petName: string; rarity: string; onClose: () => void }> = ({ petName, rarity, onClose }) => (
    <HandheldFurniCard
        actions={
            <HandheldFurniButton tone="primary" onClick={onClose}>
                {localizeWithFallback('breedpets.nestbreeding.success.button.ok', "I'm going to take good care of it!")}
            </HandheldFurniButton>
        }
        className="octane-handheld-fd-breed is-success"
        testId="handheld-pet-breeding-success"
        title={localizeWithFallback('breedpets.nestbreeding.success.header', 'Breeding over')}
        onClose={onClose}
    >
        <p className="octane-handheld-fd__text is-centred">{localizeWithFallback('breedpets.nestbreeding.success.title', 'You are now a proud owner of...')}</p>
        <HandheldFurniHero reveal className="is-name">
            {petName && <span className="octane-handheld-fd-breed__baby">{petName}</span>}
        </HandheldFurniHero>
        {rarity && <p className="octane-handheld-fd__hint is-centred">{rarity}</p>}
    </HandheldFurniCard>
);

/** Monster plants: both plants, the text, cancel and use (or accept, when the other owner asked). */
export const HandheldMonsterPlantBreedingConfirmView: FC<{
    title: string;
    text: string;
    info: string;
    parents: HandheldBreedingParent[];
    confirmLabel: string;
    cancelLabel: string;
    onCancel: () => void;
    onConfirm: () => void;
}> = (props) => {
    const { title, text, info, parents, confirmLabel, cancelLabel, onCancel, onConfirm } = props;

    return (
        <HandheldFurniCard
            actions={
                <>
                    <HandheldFurniButton onClick={onCancel}>{cancelLabel}</HandheldFurniButton>
                    <HandheldFurniButton tone="primary" onClick={onConfirm}>
                        {confirmLabel}
                    </HandheldFurniButton>
                </>
            }
            className="octane-handheld-fd-breed is-plants"
            testId="handheld-monsterplant-breeding"
            title={title}
            onClose={onCancel}
        >
            <p className="octane-handheld-fd__text">{text}</p>
            <HandheldBreedingPair parents={parents} />
            <p className="octane-handheld-fd__hint">{info}</p>
        </HandheldFurniCard>
    );
};

/** Monster plants: the seeds that came out, as a reveal. */
export const HandheldMonsterPlantBreedingResultView: FC<{
    title: string;
    text: string;
    seeds: HandheldBreedingParent[];
    closeLabel: string;
    onClose: () => void;
}> = ({ title, text, seeds, closeLabel, onClose }) => (
    <HandheldFurniCard
        actions={
            <HandheldFurniButton tone="primary" onClick={onClose}>
                {closeLabel}
            </HandheldFurniButton>
        }
        className="octane-handheld-fd-breed is-result"
        testId="handheld-monsterplant-result"
        title={title}
        onClose={onClose}
    >
        <p className="octane-handheld-fd__text">{text}</p>
        <HandheldBreedingPair parents={seeds} />
    </HandheldFurniCard>
);
