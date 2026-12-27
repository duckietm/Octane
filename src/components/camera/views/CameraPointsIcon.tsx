import type { FC } from 'react';
import ducketIcon from '../../../assets/images/camera/checkout/ducket.png';
import { LayoutCurrencyIcon } from '../../../common/layout/LayoutCurrencyIcon';

/** The currency of a camera price: AIR's ducket, or the purse icon when the hotel charges another one. */
export const CameraPointsIcon: FC<{ type?: number; className: string }> = ({ type = 0, className }) =>
    type ? <LayoutCurrencyIcon className={className} type={type} /> : <img alt="" className={className} draggable={false} src={ducketIcon} />;
