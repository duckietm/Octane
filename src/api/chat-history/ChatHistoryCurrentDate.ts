/** The time of a history line, as AIR writes it: hours, minutes and seconds on 24 hours. */
export const ChatHistoryCurrentDate = () => {
    const currentTime = new Date();

    return [currentTime.getHours(), currentTime.getMinutes(), currentTime.getSeconds()].map((part) => part.toString().padStart(2, '0')).join(':');
};
