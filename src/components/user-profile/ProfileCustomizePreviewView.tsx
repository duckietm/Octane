import type { UserProfileParser } from '@octane/renderer';
import type { FC } from 'react';
import type { ProfileBannerEntry } from '../../api';
import { ProfileBannerMoveButton } from './ProfileBannerMoveButton';
import { ProfileBannerView } from './ProfileBannerView';

interface ProfileCustomizePreviewViewProps {
    userProfile: UserProfileParser;
    banners: ReadonlyArray<ProfileBannerEntry>;
    /** When set, dragging or clicking the banner opens the editor to move it. */
    onMoveBanner?: () => void;
}

/** The banner of the profile window as it looks now, above the customiser's choices. */
export const ProfileCustomizePreviewView: FC<ProfileCustomizePreviewViewProps> = ({ userProfile, banners, onMoveBanner }) => (
    <div className="octane-profile-customize__preview">
        <ProfileBannerView userProfile={userProfile} banners={banners} placeholder className="octane-profile-customize__preview-banner">
            {onMoveBanner && <ProfileBannerMoveButton onMove={onMoveBanner} />}
        </ProfileBannerView>
    </div>
);
