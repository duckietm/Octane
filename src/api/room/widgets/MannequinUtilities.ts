import { AvatarFigurePartType, GetAvatarRenderManager, type IAvatarFigureContainer } from '@octane/renderer';

export const MannequinUtilities = {
    MANNEQUIN_FIGURE: ['hd', 99999, [99998]] as [string, number, number[]],
    MANNEQUIN_CLOTHING_PART_TYPES: [
        AvatarFigurePartType.CHEST_ACCESSORY,
        AvatarFigurePartType.COAT_CHEST,
        AvatarFigurePartType.CHEST,
        AvatarFigurePartType.LEGS,
        AvatarFigurePartType.SHOES,
        AvatarFigurePartType.WAIST_ACCESSORY
    ],

    getMergedMannequinFigureContainer(figure: string, targetFigure: string): IAvatarFigureContainer {
        const figureContainer = GetAvatarRenderManager().createFigureContainer(figure);
        const targetFigureContainer = GetAvatarRenderManager().createFigureContainer(targetFigure);

        for (const part of MannequinUtilities.MANNEQUIN_CLOTHING_PART_TYPES) figureContainer.removePart(part);

        for (const part of targetFigureContainer.getPartTypeIds())
            figureContainer.updatePart(part, targetFigureContainer.getPartSetId(part), targetFigureContainer.getPartColorIds(part));

        return figureContainer;
    },

    transformAsMannequinFigure(figureContainer: IAvatarFigureContainer): void {
        for (const part of figureContainer.getPartTypeIds()) {
            if (MannequinUtilities.MANNEQUIN_CLOTHING_PART_TYPES.indexOf(part) >= 0) continue;

            figureContainer.removePart(part);
        }

        figureContainer.updatePart(MannequinUtilities.MANNEQUIN_FIGURE[0], MannequinUtilities.MANNEQUIN_FIGURE[1], MannequinUtilities.MANNEQUIN_FIGURE[2]);
    }
};
