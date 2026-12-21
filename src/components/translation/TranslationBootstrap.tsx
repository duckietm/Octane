import type { FC } from 'react';
import { useTranslation } from '../../hooks';

/** Mounts the translation source; it reads only the settings, so the rest of the store does not re-render it. */
export const TranslationBootstrap: FC = () => {
    useTranslation('settings');

    return null;
};
