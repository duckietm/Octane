import {
    AvatarEditorFigureCategory,
    AvatarFigureContainer,
    AvatarFigurePartType,
    FigureSetIdsMessageEvent,
    GetAvatarRenderManager,
    GetRoomEngine,
    GetSessionDataManager,
    GetWardrobeMessageComposer,
    type IAvatarFigureContainer,
    type IFigurePartSet,
    type IPalette,
    type IPartColor,
    RoomObjectCategory,
    RoomObjectVariable,
    type SetType,
    UserFigureComposer,
    UserWardrobePageEvent
} from '@octane/renderer';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { createSharedFieldsHook, registerSharedHook } from '@/state/useSharedHook';
import {
    AvatarEditorColorSorter,
    AvatarEditorPartSorter,
    CreateLinkEvent,
    DEFAULT_FEMALE_FIGURE,
    DEFAULT_MALE_FIGURE,
    GetClubMemberLevel,
    GetConfigurationValue,
    getFootballGateLook,
    getFootballGatePartSets,
    getFootballGateSetTypes,
    type IAvatarEditorCategory,
    type IAvatarEditorCategoryPartItem,
    isListedInAvatarEditor,
    isWithinClubLevel,
    onSessionReset,
    type PendingClothingWear,
    Randomizer,
    resolvePendingClothingWear,
    SendMessageComposer,
    sanitizeAvatarFigure
} from '../../api';
import { getWardrobeSlotCount } from '../../api/avatar/wardrobeSlots';
import { useMessageEvent } from '../events';
import { useClubMemberLevel } from '../session/useClubMemberLevel';
import { useFigureData } from './useFigureData';

const MAX_PALETTES: number = 2;

const TORSO_SET_TYPES: string[] = [
    AvatarFigurePartType.CHEST,
    AvatarFigurePartType.CHEST_PRINT,
    AvatarFigurePartType.COAT_CHEST,
    AvatarFigurePartType.CHEST_ACCESSORY
];
const LEGS_SET_TYPES: string[] = [AvatarFigurePartType.LEGS, AvatarFigurePartType.SHOES, AvatarFigurePartType.WAIST_ACCESSORY];

/** The look a football gate stored for `gender`, or AIR's default (FurnitureClothingChangeWidgetHandler). */
const readFootballGateLook = (objectId: number, gender: string): string => {
    const roomObject = GetRoomEngine().getRoomObject(GetRoomEngine().activeRoomId, objectId, RoomObjectCategory.FLOOR);
    const model = roomObject?.model;

    return getFootballGateLook(
        gender,
        model?.getValue<string>(RoomObjectVariable.FURNITURE_CLOTHING_BOY),
        model?.getValue<string>(RoomObjectVariable.FURNITURE_CLOTHING_GIRL)
    );
};

/** What the editor is open for when it is not a football gate. */
const OWN_LOOK = {};

export interface IClothingChangeData {
    objectId: number;
    gender: string;
}

const useAvatarEditorState = () => {
    const [isVisible, setIsVisible] = useState<boolean>(false);
    const [clothingChangeData, setClothingChangeData] = useState<IClothingChangeData>(null);
    const [avatarModels, setAvatarModels] = useState<{ [index: string]: IAvatarEditorCategory[] }>({});
    const [activeModelKey, setActiveModelKey] = useState<string>('');
    /** The tab the editor goes to when it opens next, instead of the first one. */
    const openingTabRef = useRef<string | null>(null);
    const [figureSetIds, setFigureSetIds] = useState<number[]>([]);
    const [boundFurnitureNames, setBoundFurnitureNames] = useState<string[]>([]);
    // A clothing furni being used: its look is saved once the server lists the furni as bound.
    const pendingClothingWear = useRef<PendingClothingWear | null>(null);
    const openedForRef = useRef<object | null>(null);
    const [figureSetNames, setFigureSetNames] = useState<Record<number, string>>({});
    const [savedFigures, setSavedFigures] = useState<[IAvatarFigureContainer, string][]>(null);
    const { selectedColors, gender, loadAvatarData, selectPart, selectColor, fitColors, getFigureString, getFigureStringWithFace, selectedParts } =
        useFigureData();

    const clubLevel = useClubMemberLevel();

    const activeModel = useMemo(() => avatarModels[activeModelKey] ?? null, [activeModelKey, avatarModels]);

    const selectedColorParts = useMemo(() => {
        const colorSets: { [index: string]: IPartColor[] } = {};

        for (const setType of Object.keys(selectedColors)) {
            if (!selectedColors[setType]) continue;

            const parts: IPartColor[] = [];

            for (const paletteId of Object.keys(selectedColors[setType])) {
                // No figure model while a non-clothing tab (effects) is open.
                const partColor = activeModel
                    ?.find((category) => category.setType === setType)
                    ?.colorItems[paletteId]?.find((partColor) => partColor.id === selectedColors[setType][paletteId]);

                if (partColor) parts.push(partColor);
            }

            colorSets[setType] = parts;
        }

        return colorSets;
    }, [activeModel, selectedColors]);

    const getFirstSelectableColor = useCallback((setType: string) => {
        const set = GetAvatarRenderManager().structureData.getSetType(setType);

        // A set type the hotel's figuredata lacks has no palette to read.
        if (!set) return -1;

        const palette = GetAvatarRenderManager().structureData.getPalette(set.paletteID);

        if (!palette) return -1;

        for (const color of palette.colors.getValues()) {
            if (!color.isSelectable || GetClubMemberLevel() < color.clubLevel) continue;

            return color.id;
        }

        return -1;
    }, []);

    const selectEditorPart = useCallback(
        (setType: string, partId: number) => {
            if (!setType?.length) return;

            const category = activeModel?.find((category) => category.setType === setType);

            if (!category?.partItems?.length) return;

            const partItem = category.partItems.find((partItem) => partItem.id === partId);

            if (!partItem) return;

            if (partItem.isClear) {
                selectPart(setType, -1);

                return;
            }

            if (clubLevel < partItem.partSet.clubLevel) {
                CreateLinkEvent('habboUI/open/hccenter');

                return;
            }

            if (partItem.isSellableNotOwned) return;

            selectPart(setType, partId);
            fitColors(setType, partItem.maxPaletteCount ?? 0, getFirstSelectableColor(setType));

            if (setType === AvatarFigurePartType.PET) selectPart(AvatarFigurePartType.MISC, -1);
            else if (setType === AvatarFigurePartType.MISC) selectPart(AvatarFigurePartType.PET, -1);
        },
        [activeModel, clubLevel, fitColors, getFirstSelectableColor, selectPart]
    );

    const selectEditorColor = useCallback(
        (setType: string, paletteId: number, colorId: number) => {
            if (!setType?.length) return;

            const category = activeModel?.find((category) => category.setType === setType);

            if (!category?.colorItems?.length) return;

            const palette = category.colorItems[paletteId];

            if (!palette?.length) return;

            const partColor = palette.find((partColor) => partColor.id === colorId);

            if (!partColor) return;

            if (clubLevel < partColor.clubLevel) {
                CreateLinkEvent('habboUI/open/hccenter');

                return;
            }

            selectColor(setType, paletteId, colorId);
        },
        [activeModel, clubLevel, selectColor]
    );

    const randomizeCurrentFigure = useCallback(
        (ignoredSets: string[] = []) => {
            const structure = GetAvatarRenderManager().structure;
            const figureContainer = new AvatarFigureContainer('');

            const getRandomSetTypes = (requiredSets: string[], options: string[]) => {
                options = options.filter((option) => requiredSets.indexOf(option) === -1);

                return [...requiredSets, ...Randomizer.getRandomElements(options, Randomizer.getRandomNumber(options.length) + 1)];
            };

            const requiredSets = getRandomSetTypes(structure.getMandatorySetTypeIds(gender, GetClubMemberLevel()), AvatarFigurePartType.FIGURE_SETS);

            const getRandomPartSet = (setType: SetType, gender: string, clubLevel: number, figureSetIds: number[]) => {
                const options = setType.partSets.getValues().filter((option) => {
                    if (
                        !option.isSelectable ||
                        (option.gender !== 'U' && option.gender !== gender) ||
                        option.clubLevel > clubLevel ||
                        (option.isSellable && figureSetIds.indexOf(option.id) === -1)
                    )
                        return null;

                    return option;
                });

                if (!options?.length) return null;

                return Randomizer.getRandomElement(options);
            };

            const getRandomColors = (palette: IPalette, partSet: IFigurePartSet, clubLevel: number) => {
                const options = palette.colors.getValues().filter((option) => {
                    if (!option.isSelectable || option.clubLevel > clubLevel) return null;

                    return option;
                });

                if (!options?.length) return null;

                const getTotalColors = (partSet: IFigurePartSet) => {
                    const parts = partSet.parts;

                    let totalColors = 0;

                    for (const part of parts) totalColors = Math.max(totalColors, part.colorLayerIndex);

                    return totalColors;
                };

                return Randomizer.getRandomElements(options, getTotalColors(partSet));
            };

            for (const setType of ignoredSets) {
                const partSetId = selectedParts[setType];
                const colors = selectedColors[setType];

                figureContainer.updatePart(setType, partSetId, colors);
            }

            for (const type of requiredSets) {
                if (figureContainer.hasPartType(type)) continue;

                const setType = structure.figureData.getSetType(type) as SetType;
                const selectedSet = getRandomPartSet(setType, gender, GetClubMemberLevel(), figureSetIds);

                if (!selectedSet) continue;

                let selectedColors: number[] = [];

                if (selectedSet.isColorable) {
                    selectedColors = getRandomColors(structure.figureData.getPalette(setType.paletteID), selectedSet, GetClubMemberLevel()).map(
                        (color) => color.id
                    );
                }

                figureContainer.updatePart(setType.type, selectedSet.id, selectedColors);
            }

            loadAvatarData(figureContainer.getFigureString(), gender);
        },
        [figureSetIds, gender, loadAvatarData, selectedColors, selectedParts]
    );

    const nftFigureSetIds = useMemo(() => {
        const nftSetIds = new Set<number>();

        for (const [setId, furnitureName] of Object.entries(figureSetNames)) {
            if (!furnitureName?.toLowerCase().includes('nft')) continue;

            nftSetIds.add(Number(setId));
        }

        return nftSetIds;
    }, [figureSetNames]);

    // Habbo strips what the user can't wear (club level, unowned sellables, other gender) from any look it loads.
    const sanitizeFigure = useCallback(
        (figure: string, forGender: string) => {
            return sanitizeAvatarFigure(figure, GetAvatarRenderManager().structureData, {
                gender: forGender,
                clubLevel,
                ownedSetIds: [...figureSetIds, ...Array.from(nftFigureSetIds)],
                mandatorySetTypes: GetAvatarRenderManager().getMandatoryAvatarPartSetIds(forGender, clubLevel)
            });
        },
        [clubLevel, figureSetIds, nftFigureSetIds]
    );

    const loadValidAvatarData = useCallback(
        (figure: string, forGender: string) => loadAvatarData(sanitizeFigure(figure, forGender), forGender),
        [loadAvatarData, sanitizeFigure]
    );

    // One look per gender, like Habbo: switching shows the other gender's own look (or its default).
    const figuresByGenderRef = useRef<Record<string, string>>({});

    const switchGender = useCallback(
        (newGender: string) => {
            if (!newGender || newGender === gender) return;

            figuresByGenderRef.current[gender] = getFigureString;

            const nextFigure =
                figuresByGenderRef.current[newGender] ?? (newGender === AvatarFigurePartType.FEMALE ? DEFAULT_FEMALE_FIGURE : DEFAULT_MALE_FIGURE);

            loadValidAvatarData(nextFigure, newGender);
        },
        [gender, getFigureString, loadValidAvatarData]
    );

    // Read through an effect event so a later figure set update doesn't reset the edit.
    const loadOwnFigure = useEffectEvent(() => loadValidAvatarData(GetSessionDataManager().figure, GetSessionDataManager().gender));

    const getValidFigureString = useMemo(() => sanitizeFigure(getFigureString, gender), [getFigureString, gender, sanitizeFigure]);

    useMessageEvent<FigureSetIdsMessageEvent>(FigureSetIdsMessageEvent, (event) => {
        const parser = event.getParser();

        setFigureSetIds(parser.figureSetIds);
        setBoundFurnitureNames(parser.boundsFurnitureNames);
        setFigureSetNames(parser.figureSetNameMap);

        const pending = pendingClothingWear.current;
        const action = resolvePendingClothingWear(pending, parser.boundsFurnitureNames, Date.now());

        if (action === 'wait') return;

        pendingClothingWear.current = null;

        if (action === 'wear' && pending) SendMessageComposer(new UserFigureComposer(pending.gender, pending.figure));
    });

    useMessageEvent<UserWardrobePageEvent>(UserWardrobePageEvent, (event) => {
        const parser = event.getParser();
        const savedFigures: [IAvatarFigureContainer, string][] = [];

        let i = 0;

        while (i < getWardrobeSlotCount()) {
            savedFigures.push([null, null]);

            i++;
        }

        for (const [index, [look, gender]] of parser.looks.entries()) {
            const container = GetAvatarRenderManager().createFigureContainer(look);

            savedFigures[index - 1] = [container, gender];
        }

        setSavedFigures(savedFigures);
    });

    useEffect(() => {
        if (!isVisible) {
            openedForRef.current = null;
            openingTabRef.current = null;

            return;
        }

        const openedFor = clothingChangeData ?? OWN_LOOK;
        const isOpening = openedForRef.current !== openedFor;

        openedForRef.current = openedFor;

        const showClubFirst = GetConfigurationValue<boolean>('avatareditor.show.clubitems.first', false);
        const showClubDimmed = GetConfigurationValue<boolean>('avatareditor.show.clubitems.dimmed', true);
        const newAvatarModels: { [index: string]: IAvatarEditorCategory[] } = {};
        // The football gate only offers football clothes (shirts, numbers, shorts, boots), unless the hotel turns it off.
        const gatePartSets = clothingChangeData
            ? getFootballGatePartSets(
                  GetConfigurationValue<boolean>('avatareditor.footballgate.only.football.clothes', true),
                  GetConfigurationValue<unknown>('avatareditor.footballgate.parts', {})
              )
            : null;
        const buildCategory = (setType: string) => {
            const partItems: IAvatarEditorCategoryPartItem[] = [];
            const colorItems: IPartColor[][] = [];

            for (let i = 0; i < MAX_PALETTES; i++) colorItems.push([]);

            const set = GetAvatarRenderManager().structureData.getSetType(setType);

            if (!set) return null;

            const palette = GetAvatarRenderManager().structureData.getPalette(set.paletteID);

            if (!palette) return null;

            for (const partColor of palette.colors.getValues()) {
                if (!partColor?.isSelectable || !isWithinClubLevel(partColor, clubLevel, showClubDimmed)) continue;

                for (let i = 0; i < MAX_PALETTES; i++) colorItems[i].push(partColor);
            }

            const mandatorySetIds: string[] = GetAvatarRenderManager().getMandatoryAvatarPartSetIds(gender, clubLevel);

            const isntMandatorySet = mandatorySetIds.indexOf(setType) === -1;

            if (isntMandatorySet) partItems.push({ id: -1, isClear: true });

            const usesColor = setType !== AvatarFigurePartType.HEAD;
            const partSets = set.partSets;

            for (let i = partSets.length; i >= 0; i--) {
                const partSet = partSets.getWithIndex(i);

                if (!partSet?.isSelectable || (partSet.gender !== gender && partSet.gender !== AvatarFigurePartType.UNISEX)) continue;

                if (!isWithinClubLevel(partSet, clubLevel, showClubDimmed)) continue;

                if (gatePartSets && !gatePartSets[setType]?.has(partSet.id)) continue;

                const isSellableNotOwned = partSet.isSellable && figureSetIds.indexOf(partSet.id) === -1;

                // Companions too: as in the official editor they appear once bound ("Use & Bind Clothing").
                if (!isListedInAvatarEditor(partSet, figureSetIds, GetConfigurationValue<boolean>('avatareditor.show.unowned.sellables', false))) continue;

                let maxPaletteCount = 0;

                for (const part of partSet.parts) maxPaletteCount = Math.max(maxPaletteCount, part.colorLayerIndex);

                partItems.push({ id: partSet.id, partSet, usesColor, maxPaletteCount, isSellableNotOwned });
            }

            partItems.sort(AvatarEditorPartSorter(showClubFirst));

            for (let i = 0; i < MAX_PALETTES; i++) colorItems[i].sort(AvatarEditorColorSorter);

            return { setType, partItems, colorItems };
        };

        if (clothingChangeData) {
            newAvatarModels[AvatarEditorFigureCategory.TORSO] = getFootballGateSetTypes(TORSO_SET_TYPES, gatePartSets).map(buildCategory).filter(Boolean);
            newAvatarModels[AvatarEditorFigureCategory.LEGS] = getFootballGateSetTypes(LEGS_SET_TYPES, gatePartSets).map(buildCategory).filter(Boolean);

            setAvatarModels(newAvatarModels);

            if (isOpening) setActiveModelKey(AvatarEditorFigureCategory.TORSO);

            return;
        }

        // A set type missing from the hotel's figuredata builds no category: left in, the editor crashed on it.
        newAvatarModels[AvatarEditorFigureCategory.GENERIC] = [AvatarFigurePartType.HEAD].map(buildCategory).filter(Boolean);
        newAvatarModels[AvatarEditorFigureCategory.HEAD] = [
            AvatarFigurePartType.HAIR,
            AvatarFigurePartType.HEAD_ACCESSORY,
            AvatarFigurePartType.HEAD_ACCESSORY_EXTRA,
            AvatarFigurePartType.EYE_ACCESSORY,
            AvatarFigurePartType.FACE_ACCESSORY
        ]
            .map(buildCategory)
            .filter(Boolean);
        newAvatarModels[AvatarEditorFigureCategory.TORSO] = TORSO_SET_TYPES.map(buildCategory).filter(Boolean);
        newAvatarModels[AvatarEditorFigureCategory.LEGS] = LEGS_SET_TYPES.map(buildCategory).filter(Boolean);
        newAvatarModels[AvatarEditorFigureCategory.PETS] = [AvatarFigurePartType.PET].map((setType) => buildCategory(setType)).filter(Boolean);
        newAvatarModels[AvatarEditorFigureCategory.MISC] = [AvatarFigurePartType.MISC].map((setType) => buildCategory(setType)).filter(Boolean);
        // AIR NftAvatarsModel: the NFT tab lists collectible looks (useNftWardrobe), not clothing parts.
        newAvatarModels[AvatarEditorFigureCategory.NFT] = [];
        newAvatarModels[AvatarEditorFigureCategory.WARDROBE] = [];

        setAvatarModels(newAvatarModels);

        if (isOpening) setActiveModelKey(openingTabRef.current ?? AvatarEditorFigureCategory.GENERIC);

        openingTabRef.current = null;
    }, [isVisible, gender, figureSetIds, clothingChangeData, clubLevel]);

    useEffect(() => {
        if (!isVisible) return;

        if (clothingChangeData) {
            loadAvatarData(readFootballGateLook(clothingChangeData.objectId, clothingChangeData.gender), clothingChangeData.gender);

            return;
        }

        figuresByGenderRef.current = {};
        loadOwnFigure();
    }, [isVisible, loadAvatarData, clothingChangeData]);

    useEffect(() => {
        if (isVisible) SendMessageComposer(new GetWardrobeMessageComposer());
    }, [isVisible]);

    useEffect(() => onSessionReset(() => setSavedFigures(null)), []);

    const wearClothingOnceBound = useCallback((furniName: string, figure: string, gender: string) => {
        pendingClothingWear.current = { furniName, figure, gender, requestedAt: Date.now() };
    }, []);

    /** Opens the tab in an open editor, or makes it the one the editor opens on. */
    const openOnTab = useCallback((modelKey: string) => {
        openingTabRef.current = modelKey;
        setActiveModelKey(modelKey);
    }, []);

    return {
        isVisible,
        setIsVisible,
        openOnTab,
        boundFurnitureNames,
        wearClothingOnceBound,
        clothingChangeData,
        setClothingChangeData,
        avatarModels,
        activeModelKey,
        setActiveModelKey,
        selectedColorParts,
        selectEditorColor,
        selectEditorPart,
        loadAvatarData: loadValidAvatarData,
        // A collectible look (avatar editor NFT tab) loads as the server stores it: its parts come with the token.
        loadOutfitFigure: loadAvatarData,
        getFigureString,
        getValidFigureString,
        getFigureStringWithFace,
        selectedParts,
        gender,
        setGender: switchGender,
        figureSetIds,
        randomizeCurrentFigure,
        savedFigures,
        setSavedFigures,
        getFirstSelectableColor
    };
};

export const useAvatarEditor = createSharedFieldsHook(useAvatarEditorState);

registerSharedHook(useAvatarEditorState);
