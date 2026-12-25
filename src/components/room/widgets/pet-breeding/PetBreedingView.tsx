import {
    type BreedingPetInfo,
    CancelPetBreedingComposer,
    ConfirmPetBreedingComposer,
    type RarityCategoryData,
    RoomObjectCategory,
    RoomSessionConfirmPetBreedingEvent,
    RoomSessionConfirmPetBreedingResultEvent,
    RoomSessionNestBreedingSuccessEvent
} from '@octane/renderer';
import { type FC, useCallback, useState } from 'react';
import { GetPetNameMaxLength, localizeWithFallback, SendMessageComposer } from '../../../../api';
import { Button, LayoutPetImageView, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView, Text } from '../../../../common';
import { useOctaneEvent, useRoom } from '../../../../hooks';
import '../../../../css/room/RoomWidgetsSweepAir.css';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { useFurniWindowLifetime } from '../../../../hooks/rooms/widgets/furniture/useFurniWindowLifetime';
import { HandheldFurniNoticeView } from '../furniture/handheld/HandheldFurniConfirmViews';
import { HandheldPetBreedingConfirmView, HandheldPetBreedingSuccessView } from './HandheldPetBreedingView';

interface BreedingRequest {
    nestId: number;
    pet1: BreedingPetInfo;
    pet2: BreedingPetInfo;
    rarities: RarityCategoryData[];
    babyTypeId: number;
}

const RESULT_OK = 0;
const RESULT_NO_NEST = 1;
const RESULT_PETS_MISSING = 2;
const RESULT_NAME_INVALID = 3;

/** AIR ConfirmPetBreedingView draws every breed of a category as `[resultPetTypeId, breed]` in its own colours. */
const babyFigures = (rarity: RarityCategoryData, typeId: number): string[] => (rarity.breeds ?? []).map((breed) => `${typeId} ${breed} ffffff`);

const PetSummary: FC<{ pet: BreedingPetInfo; figure: string }> = ({ pet, figure }) => (
    <NativeTextTree>
        <div className="flex flex-col items-center grow rounded bg-black/10 p-2 min-w-0">
            {figure && (
                <div className="octane-pet-breeding__picture">
                    <LayoutPetImageView direction={2} figure={figure} />
                </div>
            )}
            <Text bold truncate className="octane-pet-breeding__pet-name">
                {pet.name}
            </Text>
            <Text small className="octane-pet-breeding__pet-level">
                {localizeWithFallback('breedpets.widget.pet1.level', `Level ${pet.level}`, ['level'], [pet.level.toString()])}
            </Text>
            <Text small truncate variant="muted">
                {pet.owner}
            </Text>
        </div>
    </NativeTextTree>
);

/** Habbo's breeding confirmation (name the baby) and the "proud owner" result. */
export const PetBreedingView: FC = () => {
    const [request, setRequest] = useState<BreedingRequest>(null);
    const [babyName, setBabyName] = useState('');
    const [error, setError] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [success, setSuccess] = useState<{ petName: string; rarity: number }>(null);
    const { roomSession = null } = useRoom('roomSession');
    const isHandheld = useIsHandheld();

    // Both owners get the naming dialog; once one of them breeds, the nest leaves the room and the server no longer
    // answers the other's Breed, which then hung in "sending". The dialog goes with its nest (and with the room).
    const closeRequest = useCallback(() => {
        setRequest(null);
        setError('');
        setIsSending(false);
    }, []);
    useFurniWindowLifetime(request?.nestId ?? -1, RoomObjectCategory.FLOOR, closeRequest);

    useOctaneEvent<RoomSessionConfirmPetBreedingEvent>(RoomSessionConfirmPetBreedingEvent.CONFIRM_PET_BREEDING, (event) => {
        setRequest({ nestId: event.nestId, pet1: event.pet1, pet2: event.pet2, rarities: event.rarityCategories ?? [], babyTypeId: event.resultPetTypeId });
        setBabyName('');
        setError('');
        setIsSending(false);
    });

    useOctaneEvent<RoomSessionConfirmPetBreedingResultEvent>(RoomSessionConfirmPetBreedingResultEvent.RSPFUE_CONFIRM_PET_BREEDING_RESULT, (event) => {
        setIsSending(false);

        switch (event.result) {
            case RESULT_OK:
                setRequest(null);
                return;
            case RESULT_NAME_INVALID:
                setError(localizeWithFallback('breedpets.confirmation.alert.name.invalid.desc', 'Fix the name of the baby and try again!'));
                return;
            case RESULT_NO_NEST:
                setRequest(null);
                setError(localizeWithFallback('breedpets.confirmation.alert.nonest.desc', 'Could not find the breeding nest'));
                return;
            case RESULT_PETS_MISSING:
                setRequest(null);
                setError(localizeWithFallback('breedpets.confirmation.alert.petsmissing.desc', 'Oh no, the parent pets ran off the nest!'));
                return;
        }
    });

    useOctaneEvent<RoomSessionNestBreedingSuccessEvent>(RoomSessionNestBreedingSuccessEvent.NEST_BREEDING_SUCCESS, (event) => {
        const petName = roomSession?.userDataManager?.getPetData(event.petId)?.name ?? '';

        setRequest(null);
        setSuccess({ petName, rarity: event.rarityCategory });
    });

    if (success && isHandheld) {
        return (
            <HandheldPetBreedingSuccessView
                petName={success.petName}
                rarity={localizeWithFallback(`breedpets.nestbreeding.success.raritycategory.${success.rarity}`, '')}
                onClose={() => setSuccess(null)}
            />
        );
    }

    if (success) {
        return (
            <NativeTextTree>
                <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="octane-pet-breeding" theme="primary-slim">
                    <OctaneCardHeaderView
                        headerText={localizeWithFallback('breedpets.nestbreeding.success.header', 'Breeding over')}
                        onCloseClick={() => setSuccess(null)}
                    />
                    <OctaneCardContentView center gap={2}>
                        <Text>{localizeWithFallback('breedpets.nestbreeding.success.title', 'You are now a proud owner of...')}</Text>
                        {success.petName && (
                            <Text bold className="octane-pet-breeding__pet-level">
                                {success.petName}
                            </Text>
                        )}
                        <Text small>{localizeWithFallback(`breedpets.nestbreeding.success.raritycategory.${success.rarity}`, '')}</Text>
                        <Button variant="secondary" onClick={() => setSuccess(null)}>
                            {localizeWithFallback('breedpets.nestbreeding.success.button.ok', "I'm going to take good care of it!")}
                        </Button>
                    </OctaneCardContentView>
                </OctaneCardView>
            </NativeTextTree>
        );
    }

    if (!request) {
        if (!error) return null;

        if (isHandheld) {
            return (
                <HandheldFurniNoticeView
                    buttonLabel={localizeWithFallback('generic.ok', 'OK')}
                    testId="handheld-pet-breeding-error"
                    text={error}
                    title={localizeWithFallback('breedpets.confirmation.alert.title', 'Error!')}
                    onClose={() => setError('')}
                />
            );
        }

        return (
            <NativeTextTree>
                <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="octane-pet-breeding" theme="primary-slim">
                    <OctaneCardHeaderView headerText={localizeWithFallback('breedpets.confirmation.alert.title', 'Error!')} onCloseClick={() => setError('')} />
                    <OctaneCardContentView center gap={2}>
                        <Text center>{error}</Text>
                        <Button variant="secondary" onClick={() => setError('')}>
                            {localizeWithFallback('generic.ok', 'OK')}
                        </Button>
                    </OctaneCardContentView>
                </OctaneCardView>
            </NativeTextTree>
        );
    }

    /* The packet's own figure is only a colour; the pets stand in the room. */
    const figureOf = (pet: BreedingPetInfo): string => roomSession?.userDataManager?.getPetData(pet.webId)?.figure ?? '';

    const cancel = () => {
        SendMessageComposer(new CancelPetBreedingComposer(request.nestId));
        setRequest(null);
        setError('');
    };

    const breed = () => {
        const name = babyName.trim();

        if (!name.length) {
            setError(localizeWithFallback('breedpets.confirmation.alert.name.required.desc', 'Your baby pet needs a name!'));

            return;
        }

        if (isSending) return;

        setError('');
        setIsSending(true);
        SendMessageComposer(new ConfirmPetBreedingComposer(request.nestId, name, request.pet1.webId, request.pet2.webId));
    };

    if (isHandheld) {
        return (
            <HandheldPetBreedingConfirmView
                babyName={babyName}
                chances={request.rarities.map((rarity, index) => ({
                    text: localizeWithFallback(
                        `breedpets.confirmation.widget.raritycategory.${index + 1}`,
                        `${rarity.chance}%`,
                        ['percent'],
                        [rarity.chance.toString()]
                    ),
                    figures: babyFigures(rarity, request.babyTypeId)
                }))}
                error={error}
                isSending={isSending}
                maxNameLength={GetPetNameMaxLength()}
                parents={[request.pet1, request.pet2].map((pet, index) => ({
                    key: `${index}-${pet.webId}`,
                    figure: figureOf(pet),
                    name: pet.name,
                    level: localizeWithFallback('breedpets.widget.pet1.level', `Level ${pet.level}`, ['level'], [pet.level.toString()]),
                    owner: pet.owner
                }))}
                onBabyName={setBabyName}
                onBreed={breed}
                onCancel={cancel}
            />
        );
    }

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="octane-pet-breeding" theme="primary-slim">
                <OctaneCardHeaderView headerText={localizeWithFallback('breedpets.confirmation.widget.title', 'Breeding Pets')} onCloseClick={cancel} />
                <OctaneCardContentView gap={2} overflow="auto">
                    <Text small>{localizeWithFallback('breedpets.confirmation.widget.request', 'Do you want to breed these pets?')}</Text>
                    <div className="flex gap-2">
                        <PetSummary figure={figureOf(request.pet1)} pet={request.pet1} />
                        <PetSummary figure={figureOf(request.pet2)} pet={request.pet2} />
                    </div>
                    {request.rarities.length > 0 && (
                        <div className="flex flex-col gap-0.5">
                            <Text small bold className="octane-pet-breeding__heading">
                                {localizeWithFallback('breedpets.confirmation.widget.breeding.info', 'BREEDING INFO')}
                            </Text>
                            {request.rarities.map((rarity, index) => (
                                // biome-ignore lint/suspicious/noArrayIndexKey: the position is the rarity category, the one the text key is built from
                                <div key={index}>
                                    <Text small>
                                        {localizeWithFallback(
                                            `breedpets.confirmation.widget.raritycategory.${index + 1}`,
                                            `${rarity.chance}%`,
                                            ['percent'],
                                            [rarity.chance.toString()]
                                        )}
                                    </Text>
                                    <div className="octane-pet-breeding__babies">
                                        {babyFigures(rarity, request.babyTypeId).map((figure) => (
                                            <LayoutPetImageView key={figure} headOnly direction={2} figure={figure} />
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    <label className="flex flex-col gap-1">
                        <Text small bold className="octane-pet-breeding__heading">
                            {localizeWithFallback('breedpets.confirmation.widget.baby.name', "BABY'S NAME")}
                        </Text>
                        <input
                            className="form-control form-control-sm"
                            maxLength={GetPetNameMaxLength()}
                            type="text"
                            value={babyName}
                            onChange={(event) => setBabyName(event.target.value)}
                            onKeyDown={(event) => event.key === 'Enter' && breed()}
                        />
                    </label>
                    {error && (
                        <Text small className="text-[#a81a12]">
                            {error}
                        </Text>
                    )}
                    <div className="flex justify-between gap-1 mt-auto">
                        <Button variant="secondary" onClick={cancel}>
                            {localizeWithFallback('breedpets.confirmation.widget.button.cancel', 'No thanks, maybe later!')}
                        </Button>
                        <Button variant="secondary" disabled={isSending} onClick={breed}>
                            {localizeWithFallback('breedpets.confirmation.widget.button.breed', "Let's Breed")}
                        </Button>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
