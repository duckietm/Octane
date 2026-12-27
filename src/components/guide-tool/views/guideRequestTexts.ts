import { LocalizeText } from '../../../api';

/** 1 asks for instructions; the other kinds (0, and 2 for a new player) are tours through the hotel. */
const isTour = (requestType: number): boolean => requestType !== 1;

export const guideRequestTitle = (requestType: number): string =>
    LocalizeText(isTour(requestType) ? 'guide.help.request.guide.accept.tour_request.title' : 'guide.help.request.guide.accept.request.title');

export const guideRequestTypeText = (requestType: number): string => LocalizeText(`guide.help.request.type.${isTour(requestType) ? 0 : 1}`);
