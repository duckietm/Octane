export const CloneObject = <T>(object: T): T => {
    if (object == null || 'object' !== typeof object) return object;

    // @ts-expect-error
    const copy = new object.constructor();

    for (const attr in object) {
        if (Object.hasOwn(object, attr)) copy[attr] = object[attr];
    }

    return copy;
};
