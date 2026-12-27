import { type FC, useMemo } from 'react';
import {
    LocalizeText,
    localizeWithFallback,
    type NotificationAlertItem,
    NotificationAlertType,
    OpenUrl,
    parseOctaneInfo as parseInfoSections,
    OCTANE_REPORT_ISSUES_URL as REPORT_ISSUES_URL,
    OCTANE_INFO_SECTION_ICON as sectionIcon,
    splitInfoLine as splitLabel
} from '../../../../api';
import { Button, Column, Flex, LayoutAvatarImageView, LayoutNotificationAlertView, type LayoutNotificationAlertViewProps, Text } from '../../../../common';
import { NativeTextTree } from '../../../../common/native-text/NativeTextTree';
import { useIsHandheld } from '../../../../hooks/handheld/useHandheldLayout';
import { HandheldOctaneInfoAlertView } from './HandheldOctaneInfoAlertView';

const INFO_AVATAR_FIGURE = 'hr-831-61.hd-180-2.lg-270-100.sh-290-110.ha-3129-100.fa-1205-63.cc-3039-100';

interface OctaneInfoAlertViewProps extends LayoutNotificationAlertViewProps {
    item: NotificationAlertItem;
}

export const OctaneInfoAlertView: FC<OctaneInfoAlertViewProps> = (props) => {
    const { item = null, title: titleProp = null, onClose = null, ...rest } = props;

    const { version, sections } = useMemo(() => {
        const text = item?.messages?.[0] || '';
        return parseInfoSections(text);
    }, [item]);

    const rawTitle = titleProp || item?.title || '';
    const displayTitle = rawTitle && rawTitle !== 'nitro.info.title' ? rawTitle : localizeWithFallback('octane.notification_center.hotel_info', 'Hotel Info');
    const isHandheld = useIsHandheld();

    if (isHandheld) {
        return (
            <HandheldOctaneInfoAlertView
                avatarFigure={INFO_AVATAR_FIGURE}
                sections={sections}
                title={displayTitle}
                version={version}
                onClose={() => onClose?.()}
                onReport={() => OpenUrl(REPORT_ISSUES_URL)}
            />
        );
    }

    return (
        <NativeTextTree>
            <LayoutNotificationAlertView title={displayTitle} onClose={onClose} {...rest} type={NotificationAlertType.OCTANE_INFO}>
                <div className="octane-info-hero">
                    <div className="octane-info-hero-stars" />
                    {version && (
                        <div className="octane-info-version-badge">
                            <span className="octane-info-version-spark">✦</span>
                            <span className="octane-info-version-text">{version}</span>
                            <span className="octane-info-version-spark">✦</span>
                        </div>
                    )}
                </div>
                <Flex fullHeight gap={2} overflow="hidden" className="octane-info-content">
                    <div className="octane-info-avatar-wrap shrink-0">
                        <LayoutAvatarImageView figure={INFO_AVATAR_FIGURE} direction={2} classNames={['octane-info-avatar']} />
                        <div className="octane-info-avatar-shadow" />
                    </div>
                    <Column fullWidth gap={2} overflow="auto" className="octane-info-body">
                        {sections.map((section, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: the sections are the blocks of one text in order, and two can share a title and a kind
                            <div key={index} className={`octane-info-section octane-info-section-${section.kind}`}>
                                <div className="octane-info-section-header">
                                    <span className="octane-info-section-icon">{sectionIcon[section.kind]}</span>
                                    <span className="octane-info-section-title">{section.title}</span>
                                </div>
                                <div className="octane-info-section-body">
                                    {section.kind === 'credits' ? (
                                        <ul className="octane-info-credits-list">
                                            {section.lines.map((line, i) => (
                                                // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one text block, and a line can repeat
                                                <li key={i}>
                                                    <span className="octane-info-credit-star">★</span>
                                                    <span>{line}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <ul className="octane-info-stats-list">
                                            {section.lines.map((line, i) => {
                                                const { label, value } = splitLabel(line);
                                                return (
                                                    // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one text block, and a line can repeat
                                                    <li key={i}>
                                                        {label && <span className="octane-info-stat-label">{label}</span>}
                                                        <span className="octane-info-stat-value">{value}</span>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        ))}
                        <div className="octane-info-footer">
                            <Text center small italics>
                                {localizeWithFallback('octane.notification_center.found_a_bug_help_us_improve', 'Found a bug? Help us improve!')}
                            </Text>
                            <Flex gap={1} fullWidth className="octane-info-actions">
                                <Button fullWidth variant="success" className="octane-info-report-btn" onClick={() => OpenUrl(REPORT_ISSUES_URL)}>
                                    <span>{localizeWithFallback('octane.notification_center.report_issues', '🐞 Report Issues')}</span>
                                </Button>
                                <Button fullWidth onClick={onClose}>
                                    {LocalizeText('generic.close')}
                                </Button>
                            </Flex>
                        </div>
                    </Column>
                </Flex>
            </LayoutNotificationAlertView>
        </NativeTextTree>
    );
};
