import type { FC } from 'react';
import { WiredFurniType } from '../../../../api';
import { useWired } from '../../../../hooks';
import { WiredExtraBaseView } from './WiredExtraBaseView';

export const WiredExtraMoveNoAnimationView: FC = () => {
    const { setIntParams = null, setStringParam = null } = useWired('setIntParams', 'setStringParam');

    const save = () => {
        setIntParams([]);
        setStringParam('');
    };

    return <WiredExtraBaseView hasSpecialInput={true} requiresFurni={WiredFurniType.STUFF_SELECTION_OPTION_NONE} save={save} cardStyle={{ width: 320 }} />;
};
