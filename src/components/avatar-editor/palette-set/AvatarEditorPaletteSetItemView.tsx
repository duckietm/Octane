import type { IPartColor } from '@octane/renderer';
import type { ButtonHTMLAttributes, CSSProperties, FC } from 'react';
import { ColorUtils, GetRenamedSwitch } from '../../../api';
import hcSmallSrc from '../../../assets/images/avatareditor/air/hc-small.png';
import { NativeTextTree } from '../../../common/native-text/NativeTextTree';
import { ToggleButton } from '../../../common/ToggleButton';
import { useClubMemberLevel } from '../../../hooks';

export const AvatarEditorPaletteSetItem: FC<
    {
        partColor: IPartColor;
        isSelected: boolean;
    } & ButtonHTMLAttributes<HTMLButtonElement>
> = (props) => {
    const { partColor = null, isSelected = false, className = '', style = {}, ...rest } = props;

    const clubMemberLevel = useClubMemberLevel();

    if (!partColor) return null;

    const isHC = GetRenamedSwitch('hc.enabled', 'hc.disabled') && partColor.clubLevel > 0;
    const isLocked = isHC && clubMemberLevel < partColor.clubLevel;

    return (
        <NativeTextTree>
            <ToggleButton
                type="button"
                pressed={isSelected}
                className={`avatar-editor-palette-item${isSelected ? ' is-selected' : ''}${isLocked ? ' is-locked' : ''}${className ? ` ${className}` : ''}`}
                style={style as CSSProperties}
                {...(rest as Record<string, unknown>)}
            >
                <span className="avatar-editor-palette-color" style={{ backgroundColor: ColorUtils.makeColorNumberHex(partColor.rgb & 0xffffff) }} />
                <span className="avatar-editor-palette-frame" />
                {isHC && <img className="avatar-editor-palette-hc" src={hcSmallSrc} alt="" draggable={false} />}
            </ToggleButton>
        </NativeTextTree>
    );
};
