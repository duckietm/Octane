import type { FC } from 'react';
import { WiredActionCinematicTargetView } from './WiredActionCinematicTargetView';

/** Official wf_act_cine_close_speech (86, AIR `?_-61V?`): closes the speakers' cinematic bubbles for the viewers. */
export const WiredActionCinematicCloseSpeechView: FC<{}> = () => (
    <WiredActionCinematicTargetView testId="wired-cinematic-close-speakers" titleFallback="Speakers" titleKey="wiredfurni.params.cinematic.speech.speakers" />
);
