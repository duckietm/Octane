import { type FC, useCallback } from 'react';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useWired } from '../../../../hooks';
import { WiredSelectorBaseView } from './WiredSelectorBaseView';

export const WiredSelectorFurniSignalView: FC = () => {
    const { setIntParams = null } = useWired('setIntParams');

    const save = useCallback(() => {
        setIntParams([]);
    }, [setIntParams]);

    return (
        <NativeTextTree>
            <WiredSelectorBaseView hasSpecialInput={true} requiresFurni={0} save={save} hideDelay={true} cardStyle={{ width: 400 }} />
        </NativeTextTree>
    );
};
