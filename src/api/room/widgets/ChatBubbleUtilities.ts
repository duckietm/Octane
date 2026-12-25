import {
    AvatarFigurePartType,
    AvatarScaleType,
    AvatarSetType,
    GetAvatarRenderManager,
    GetRoomEngine,
    PetFigureData,
    TextureUtils,
    Vector3d
} from '@octane/renderer';

const MAX_CACHE_SIZE = 1024;

const AVATAR_IMAGE_PENDING_CACHE: Map<string, Promise<string>> = new Map();
const PET_IMAGE_PENDING_CACHE: Map<string, Promise<string>> = new Map();

let placeHolderImageUrl = '';

const pruneCache = <T>(cache: Map<string, T>, maxSize: number = MAX_CACHE_SIZE): void => {
    if (cache.size <= maxSize) return;

    const deleteCount = cache.size - maxSize;
    const iterator = cache.keys();

    for (let i = 0; i < deleteCount; i++) {
        cache.delete(iterator.next().value as string);
    }
};

const touch = <T>(cache: Map<string, T>, key: string): T => {
    const value = cache.get(key);

    if (value === undefined) return undefined;

    cache.delete(key);
    cache.set(key, value);

    return value;
};

export const ChatBubbleUtilities = {
    AVATAR_COLOR_CACHE: new Map<string, number>(),
    AVATAR_IMAGE_CACHE: new Map<string, string>(),
    PET_IMAGE_CACHE: new Map<string, string>(),

    async setFigureImage(figure: string): Promise<string> {
        const avatarImage = GetAvatarRenderManager().createAvatarImage(figure, AvatarScaleType.LARGE, null, {
            resetFigure: (figure) => ChatBubbleUtilities.setFigureImage(figure),
            dispose: () => {
                // Nothing to release.
            },
            disposed: false
        });

        if (!avatarImage) return null;

        try {
            const isPlaceholder = avatarImage.isPlaceholder();

            if (isPlaceholder && placeHolderImageUrl?.length) return placeHolderImageUrl;

            const imageUrl = avatarImage.processAsImageUrl(AvatarSetType.HEAD);

            // A placeholder head is never cached for the figure: the download
            // listener calls back here once the real parts are in.
            if (isPlaceholder) {
                placeHolderImageUrl = imageUrl;

                return imageUrl;
            }

            const color = avatarImage.getPartColor(AvatarFigurePartType.CHEST);

            // Keyed by the figure the caller asked for, which is what the chat
            // widget looks the colour up with afterwards.
            ChatBubbleUtilities.AVATAR_COLOR_CACHE.set(figure, color?.rgb || 16777215);
            ChatBubbleUtilities.AVATAR_IMAGE_CACHE.set(figure, imageUrl);

            pruneCache(ChatBubbleUtilities.AVATAR_COLOR_CACHE);
            pruneCache(ChatBubbleUtilities.AVATAR_IMAGE_CACHE);

            return imageUrl;
        } finally {
            avatarImage.dispose();
        }
    },

    async getUserImage(figure: string): Promise<string> {
        const existing = touch(ChatBubbleUtilities.AVATAR_IMAGE_CACHE, figure);

        if (existing) {
            // A busy speaker keeps both head and colour at the young end.
            touch(ChatBubbleUtilities.AVATAR_COLOR_CACHE, figure);

            return existing;
        }

        const pending = AVATAR_IMAGE_PENDING_CACHE.get(figure);

        if (pending !== undefined) return pending;

        const request = ChatBubbleUtilities.setFigureImage(figure);

        AVATAR_IMAGE_PENDING_CACHE.set(figure, request);

        try {
            return await request;
        } finally {
            if (AVATAR_IMAGE_PENDING_CACHE.get(figure) === request) AVATAR_IMAGE_PENDING_CACHE.delete(figure);
        }
    },

    async getPetImage(figure: string, direction: number, _arg_3: boolean, scale: number = 64, posture: string = null) {
        const cacheKey = `${figure}-${posture || 'std'}-${direction}-${scale}`;
        let existing = touch(ChatBubbleUtilities.PET_IMAGE_CACHE, cacheKey);

        if (existing) return existing;

        const pending = PET_IMAGE_PENDING_CACHE.get(cacheKey);

        if (pending !== undefined) return pending;

        const resultPromise = (async () => {
            const figureData = new PetFigureData(figure);
            const typeId = figureData.typeId;

            const getImageUrl = async (imageResult) => {
                if (!imageResult) return null;

                const image = await imageResult.getImage();

                if (image) return image.src;
                if (imageResult.data) return TextureUtils.generateImageUrl(imageResult.data);

                return null;
            };

            let listenerResolve = null;

            const listenerPromise = new Promise<string>((resolve) => {
                listenerResolve = resolve;
            });

            const imageResult = GetRoomEngine().getRoomObjectPetImage(
                typeId,
                figureData.paletteId,
                figureData.color,
                new Vector3d(direction * 45),
                scale,
                {
                    imageReady: async (result) => listenerResolve(await getImageUrl(result)),
                    imageFailed: () => listenerResolve(null)
                },
                false,
                0,
                figureData.customParts,
                posture
            );

            let resolvedImage: string = null;

            if (imageResult?.id > 0) {
                resolvedImage = await Promise.race([listenerPromise, new Promise<string>((resolve) => setTimeout(() => resolve(null), 2500))]);
            }

            if (!resolvedImage) resolvedImage = await getImageUrl(imageResult);

            if (resolvedImage) {
                ChatBubbleUtilities.PET_IMAGE_CACHE.set(cacheKey, resolvedImage);
                pruneCache(ChatBubbleUtilities.PET_IMAGE_CACHE);
            }

            return resolvedImage;
        })();

        PET_IMAGE_PENDING_CACHE.set(cacheKey, resultPromise);

        try {
            existing = await resultPromise;
        } finally {
            PET_IMAGE_PENDING_CACHE.delete(cacheKey);
        }

        return existing;
    }
};
