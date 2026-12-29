import type { FC } from 'react';
import { localizeWithFallback } from '../../api';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

/** AIR's loading state: the content greyed out under "Loading..." until the server answered. */
export const WiredMenuLoading: FC = () => (
    <NativeTextTree>
        <div className="octane-wired-loading" role="status">
            {localizeWithFallback('wiredmenu.title.loading', 'Loading...')}
        </div>
    </NativeTextTree>
);
