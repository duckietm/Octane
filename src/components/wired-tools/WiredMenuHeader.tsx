import type { FC } from 'react';
import wiredBoxLines from '../../assets/images/wiredtools/wired_box_lines.png';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';

/** The left edges of AIR's seven box drawings; every other one hangs higher. */
const LINE_OFFSETS = [8, 78, 148, 218, 288, 358, 428];

/** The blue strip under the tabs (AIR wired_menu_view "header", 498 x 50) with the open tab's title. */
export const WiredMenuHeader: FC<{ title: string }> = ({ title }) => (
    <NativeTextTree>
        <div className="octane-wired-header">
            {LINE_OFFSETS.map((left, index) => (
                <img key={left} alt="" className="octane-wired-header__lines" src={wiredBoxLines} style={{ left, top: index % 2 ? -20 : 20 }} />
            ))}
            <h2 className="octane-wired-header__title">{title}</h2>
        </div>
    </NativeTextTree>
);
