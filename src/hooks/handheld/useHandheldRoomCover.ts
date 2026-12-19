import { type RefObject, useEffect } from 'react';
import { addRoomCover, isOpaqueBackground } from '../../api/handheld/handheldRoomRendering';

/**
 * While `fullScreen` is true (a phone sheet window filling the screen, placed and not put aside) and the element paints an
 * opaque background, the room canvas under it is not drawn (RoomDrawGate). A see-through full-screen layer (the camera's
 * viewfinder, the dim layer of a shop card) keeps the room drawn: its computed background is not opaque.
 */
export const useHandheldRoomCover = (elementRef: RefObject<HTMLElement | null>, fullScreen: boolean): void => {
    useEffect(() => {
        const element = elementRef.current;

        if (!fullScreen || !element || typeof window.getComputedStyle !== 'function') return;

        const style = window.getComputedStyle(element);

        if (style.visibility === 'hidden' || style.display === 'none' || !isOpaqueBackground(style)) return;

        return addRoomCover();
    }, [elementRef, fullScreen]);
};
