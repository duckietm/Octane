import { AvatarFigurePartType } from '@octane/renderer';
import { useCallback, useMemo, useState } from 'react';
import { fitPartColors } from '../../api';

const useFigureDataState = () => {
    const [selectedParts, setSelectedParts] = useState<{ [index: string]: number }>({});
    const [selectedColors, setSelectedColors] = useState<{ [index: string]: number[] }>({});
    const [gender, setGender] = useState<string>(AvatarFigurePartType.MALE);

    const loadAvatarData = useCallback((figureString: string, gender: string) => {
        const parse = (figure: string) => {
            const sets = figure.split('.');

            if (!sets?.length) return;

            const partSets: { [index: string]: number } = {};
            const colorSets: { [index: string]: number[] } = {};

            for (const set of sets) {
                const parts = set.split('-');

                if (!parts.length) continue;

                const setType = parts[0];
                const partId = parseInt(parts[1], 10);
                const colorIds: number[] = [];

                let offset = 2;

                while (offset < parts.length) {
                    colorIds.push(parseInt(parts[offset], 10));

                    offset++;
                }

                if (!colorIds.length) colorIds.push(0);

                if (partId >= 0) partSets[setType] = partId;

                if (colorIds.length) colorSets[setType] = colorIds;
            }

            return { partSets, colorSets };
        };

        const { partSets, colorSets } = parse(figureString);

        setSelectedParts(partSets);
        setSelectedColors(colorSets);
        setGender(gender);
    }, []);

    const selectPart = useCallback((setType: string, partId: number) => {
        if (!setType?.length) return;

        setSelectedParts((prevValue) => {
            const newValue = { ...prevValue };

            if (partId === -1) delete newValue[setType];
            else newValue[setType] = partId;

            return newValue;
        });
    }, []);

    const selectColor = useCallback((setType: string, paletteId: number, colorId: number) => {
        if (!setType?.length) return;

        setSelectedColors((prevValue) => {
            const colors = [...(prevValue[setType] ?? [])];

            while (colors.length < paletteId) colors.push(0);

            colors[paletteId] = colorId;

            return { ...prevValue, [setType]: colors };
        });
    }, []);

    /** Keeps one colour per layer of the part just chosen; a layer without one gets `defaultColor`. */
    const fitColors = useCallback((setType: string, layerCount: number, defaultColor: number) => {
        setSelectedColors((prevValue) => ({ ...prevValue, [setType]: fitPartColors(prevValue[setType] ?? [], layerCount, defaultColor) }));
    }, []);

    const getFigureString = useMemo(() => {
        let figureString = '';

        const partSets: string[] = [];
        const setTypes = Object.keys(selectedParts);

        for (const setType of setTypes) {
            const partId = selectedParts[setType];

            if (!partId) continue;

            let setPart = `${setType}-${partId}`;

            if (selectedColors[setType]?.length) {
                let i = 0;

                while (i < selectedColors[setType].length) {
                    setPart += `-${selectedColors[setType][i]}`;

                    i++;
                }
            }

            partSets.push(setPart);
        }

        for (const partSet of partSets) {
            figureString += partSet;

            if (partSets.indexOf(partSet) < partSets.length - 1) figureString += '.';
        }

        return figureString;
    }, [selectedParts, selectedColors]);

    const getFigureStringWithFace = useCallback(
        (overridePartId: number, override: boolean = true) => {
            const figureSets = [AvatarFigurePartType.HEAD].map((setType) => {
                const partId = setType === AvatarFigurePartType.HEAD && override ? overridePartId : selectedParts[setType];
                const colors = selectedColors[setType] || [];

                let figureSet = `${setType}-${partId}`;

                if (partId >= 0) figureSet += colors.map((color) => `-${color}`).join('');

                return figureSet;
            });

            return figureSets.join('.');
        },
        [selectedParts, selectedColors]
    );

    return { selectedParts, selectedColors, gender, setGender, loadAvatarData, selectPart, selectColor, fitColors, getFigureString, getFigureStringWithFace };
};

export const useFigureData = useFigureDataState;
