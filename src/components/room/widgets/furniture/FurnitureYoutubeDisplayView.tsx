import { type FC, useRef } from 'react';
import { LocalizeText, YoutubeVideoPlaybackStateEnum } from '../../../../api';
import { AutoGrid, LayoutGridItem, OctaneCardContentView, OctaneCardHeaderView, OctaneCardView } from '../../../../common';
import { BaseButton } from '../../../../common/BaseButton';
import { useFurnitureYoutubeWidget } from '../../../../hooks';
import ReactPlayer from '../../../youtube/YoutubeReactPlayer';
import '../../../../css/room/FurniWindowsCAir.css';
import { HANDHELD_TOUCH_FRAME_SCALE } from '../../../../api/handheld/handheldWindowFit';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldYoutubeDisplayView } from './handheld/HandheldVideoViews';

export const FurnitureYoutubeDisplayView: FC = () => {
    const {
        objectId = -1,
        videoId = null,
        videoStart = 0,
        videoEnd = 0,
        currentVideoState = null,
        selectedVideo = null,
        playlists = [],
        hasControl = false,
        onClose = null,
        previous = null,
        next = null,
        pause = null,
        play = null,
        selectVideo = null
    } = useFurnitureYoutubeWidget();
    const playerRef = useRef<HTMLVideoElement>(null);
    const isHandheld = useIsHandheld();

    const handlePlay = () => {
        if (objectId === -1) return;
        if (currentVideoState !== YoutubeVideoPlaybackStateEnum.PLAYING) play();
    };

    const handlePause = () => {
        if (objectId === -1) return;
        if (currentVideoState !== YoutubeVideoPlaybackStateEnum.PAUSED) pause();
    };

    if (objectId === -1) return null;

    const playing = currentVideoState === null ? true : currentVideoState === YoutubeVideoPlaybackStateEnum.PLAYING;

    // One player for both layouts: the same props, events and player options; only its size follows the screen.
    const player =
        videoId && videoId.length > 0 ? (
            <ReactPlayer
                ref={playerRef}
                src={`https://www.youtube.com/watch?v=${videoId}`}
                width={isHandheld ? '100%' : 500}
                height={isHandheld ? '100%' : 375}
                playing={playing}
                controls={false}
                onPlay={handlePlay}
                onPause={handlePause}
                config={{
                    youtube: {
                        disablekb: 1,
                        origin: window.origin,
                        start: videoStart,
                        end: videoEnd
                    }
                }}
            />
        ) : null;

    const hasPlaylist = !!selectedVideo?.length;

    if (isHandheld)
        return (
            <HandheldYoutubeDisplayView
                hasControl={hasControl}
                hasPlaylist={hasPlaylist}
                player={player}
                playlists={playlists ?? []}
                selectedVideo={selectedVideo}
                onClose={onClose}
                onNext={next}
                onPrevious={previous}
                onSelect={(video) => selectVideo(video)}
            />
        );

    return (
        <NativeTextTree>
            <OctaneCardView handheldScale={HANDHELD_TOUCH_FRAME_SCALE} className="youtube-tv-widget">
                <OctaneCardHeaderView headerText={LocalizeText('catalog.page.youtube_tvs')} onCloseClick={onClose} />
                <OctaneCardContentView>
                    <div className="row size-full">
                        <div className="youtube-video-container col-span-9 overflow-hidden">
                            {player}
                            {(!videoId || videoId.length === 0) && (
                                <div className="empty-video size-full justify-center items-center flex">
                                    {LocalizeText('widget.furni.video_viewer.no_videos')}
                                </div>
                            )}
                        </div>
                        <div className="playlist-container col-span-3 flex flex-col">
                            {hasControl && (
                                <span className="playlist-controls justify-center flex">
                                    <BaseButton
                                        type="button"
                                        className={`icon icon-youtube-prev ${hasPlaylist ? 'cursor-pointer' : 'opacity-50'}`}
                                        disabled={!hasPlaylist}
                                        onClick={previous}
                                    />
                                    <BaseButton
                                        type="button"
                                        className={`icon icon-youtube-next ${hasPlaylist ? 'cursor-pointer' : 'opacity-50'}`}
                                        disabled={!hasPlaylist}
                                        onClick={next}
                                    />
                                </span>
                            )}
                            <div className="mb-1">{LocalizeText('widget.furni.video_viewer.playlists')}</div>
                            <AutoGrid className="mb-1" columnCount={1} columnMinHeight={100} columnMinWidth={80} overflow="auto">
                                {playlists?.map((entry, index) => {
                                    return (
                                        <LayoutGridItem
                                            component={BaseButton}
                                            type="button"
                                            disabled={!hasControl}
                                            // biome-ignore lint/suspicious/noArrayIndexKey: a playlist entry carries no id and the same video can be listed twice
                                            key={index}
                                            itemActive={entry.video === selectedVideo}
                                            onClick={() => selectVideo(entry.video)}
                                        >
                                            <b>{entry.title}</b>
                                        </LayoutGridItem>
                                    );
                                })}
                            </AutoGrid>
                        </div>
                    </div>
                </OctaneCardContentView>
            </OctaneCardView>
        </NativeTextTree>
    );
};
