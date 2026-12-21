import type { FC } from 'react';
import { LocalizeText } from '../../api';
import { NativeTextTree } from '../../common/native-text/NativeTextTree';
import { Radio } from '../../common/Radio';

export interface SoundboardRoomModeViewProps {
    roomMode: number;
    onRoomMode: (mode: number) => void;
}

const MODES: { mode: number; label: string; description: string }[] = [
    { mode: 1, label: 'soundboard.room.mode.everyone', description: 'soundboard.room.mode.everyone.desc' },
    { mode: 2, label: 'soundboard.room.mode.rights', description: 'soundboard.room.mode.rights.desc' },
    { mode: 0, label: 'soundboard.room.mode.off', description: 'soundboard.room.mode.off.desc' }
];

/** Who may play in this room, for its owner (the server checks it again): the same three modes as the room settings. */
export const SoundboardRoomModeView: FC<SoundboardRoomModeViewProps> = ({ roomMode, onRoomMode }) => (
    <NativeTextTree>
        <div className="soundboard-room" data-testid="soundboard-room">
            <span className="soundboard-section-label">{LocalizeText('soundboard.room.allow')}</span>
            {MODES.map(({ mode, label, description }) => (
                <label key={mode} className="soundboard-room__option" data-checked={roomMode === mode || undefined}>
                    <Radio name="soundboard-room-mode" checked={roomMode === mode} onCheckedChange={() => roomMode !== mode && onRoomMode(mode)} />
                    <span className="soundboard-room__text">
                        <span className="soundboard-room__label">{LocalizeText(label)}</span>
                        <span className="soundboard-room__desc">{LocalizeText(description)}</span>
                    </span>
                </label>
            ))}
        </div>
    </NativeTextTree>
);
