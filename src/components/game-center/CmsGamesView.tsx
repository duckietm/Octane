import { useCmsGames } from '../../hooks/game-center/useCmsGames';

/** Mounts the CMS games link (`useCmsGames`); the games themselves are drawn by the CMS page, so this renders nothing. */
export const CmsGamesView = () => {
    useCmsGames();

    return null;
};
