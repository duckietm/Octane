import { PetRenameResultEvent, RenamePetComposer, RoomObjectCategory } from '@octane/renderer';
import { type FC, useState } from 'react';
import { type AvatarInfoPet, GetPetNameMaxLength, LocalizeText, localizeWithFallback, SendMessageComposer } from '../../../../api';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useMessageEvent } from '../../../../hooks';
import { AvatarInfoBotSkillButtonsView, AvatarInfoBotSkillWindowView } from './AvatarInfoBotSkillWindowView';

/** The server checks the length too; this only keeps the field from taking more than any hotel allows. */

/** The text for a refused rename (result codes of PetRenameResultParser); empty for a rename that went through. */
export const petRenameErrorText = (result: number): string => {
    switch (result) {
        case 0:
            return '';
        case 1:
            return localizeWithFallback('catalog.alert.petname.short', 'That name is too short.');
        case 2:
            return localizeWithFallback('catalog.alert.petname.long', 'That name is too long.');
        case 3:
            return localizeWithFallback('catalog.alert.petname.chars', 'That name has characters that are not allowed.');
        case 5:
            return localizeWithFallback('pet.rename.error.not_yours', 'You can only rename your own pets.');
        default:
            return localizeWithFallback('catalog.alert.petname.bobba', 'That name is not allowed.');
    }
};

interface AvatarInfoPetRenameViewProps {
    pet: AvatarInfoPet;
    onClose: () => void;
    /** Phone layout: back to the pet's drawer. */
    onBack?: () => void;
}

/** Renames one of the player's own pets, in the bot name window. It stays open until the server takes the name. */
export const AvatarInfoPetRenameView: FC<AvatarInfoPetRenameViewProps> = (props) => {
    const { pet, onClose, onBack } = props;
    const [name, setName] = useState(pet.name ?? '');
    const [error, setError] = useState('');

    useMessageEvent<PetRenameResultEvent>(PetRenameResultEvent, (event) => {
        const parser = event.getParser();

        if (!parser || parser.petId !== pet.id) return;

        const text = petRenameErrorText(parser.result);

        if (!text) onClose();
        else setError(text);
    });

    const save = () => {
        const trimmed = name.trim();

        if (!trimmed.length) {
            setError(petRenameErrorText(1));
            return;
        }

        if (trimmed === pet.name) {
            onClose();
            return;
        }

        setError('');
        SendMessageComposer(new RenamePetComposer(pet.id, trimmed));
    };

    return (
        <NativeTextTree>
            <AvatarInfoBotSkillWindowView
                category={RoomObjectCategory.UNIT}
                layout="name"
                objectId={pet.roomIndex}
                onBack={onBack}
                onClose={onClose}
                title={localizeWithFallback('pet.rename.title', 'Rename pet')}
            >
                <div
                    className={`air-bot-skill-label air-bot-skill-label--name${error ? ' air-bot-skill-label--error' : ''}`}
                    role={error ? 'alert' : undefined}
                >
                    {error || localizeWithFallback('pet.rename.new.name', 'Choose a new name:')}
                </div>
                <input
                    autoFocus
                    aria-label={localizeWithFallback('pet.rename.new.name', 'Choose a new name:')}
                    className="air-bot-skill-input air-bot-skill-name-input"
                    maxLength={GetPetNameMaxLength()}
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && save()}
                />
                <AvatarInfoBotSkillButtonsView cancelLabel={LocalizeText('cancel')} saveLabel={LocalizeText('save')} onCancel={onClose} onSave={save} />
            </AvatarInfoBotSkillWindowView>
        </NativeTextTree>
    );
};
