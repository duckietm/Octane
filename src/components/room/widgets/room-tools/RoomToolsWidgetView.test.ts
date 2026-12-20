import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('RoomToolsWidgetView AIR toolbar', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/room/widgets/room-tools/RoomToolsWidgetView.tsx'), 'utf8');
    const helpers = readFileSync(join(process.cwd(), 'src/components/room/widgets/room-tools/roomZoom.helpers.ts'), 'utf8');
    const css = readFileSync(join(process.cwd(), 'src/css/room/RoomWidgets.css'), 'utf8');

    it('renders level controls and a collapsible side rail', () => {
        expect(source).toContain('room-tools-zoom-row');
        expect(source).toContain('room-tools-zoom-button');
        expect(source).toContain('room-tools-collapse-toggle');
        expect(source).toContain("LocalizeText('room.zoom.text', ['zoom_level'], [getZoomText(zoomScale, zoomScales)])");
    });

    it('keeps renderer zoom side effects outside React state updaters', () => {
        expect(source).not.toMatch(/setZoomScale\s*\([^)]*=>[\s\S]{0,500}applyRoomZoom/);
        expect(source).toContain('getNextZoomScale(currentScale, direction, getRoomZoomScales())');
        expect(source).toContain('applyRoomZoom(roomSession.roomId, logicalScale)');
    });

    it('drops the room geometry to size-32 below 1x for crisp zoomed-out furni', () => {
        expect(helpers).toContain('geometry.performZoomOut()');
        expect(helpers).toContain('geometry.performZoomIn()');
        expect(helpers).toContain('RoomGeometry.SCALE_ZOOMED_IN / RoomGeometry.SCALE_ZOOMED_OUT');
    });

    it('tells the purse zoom indicator the zoom of the open room, and clears it when the room goes', () => {
        expect(source).toContain("setIndicatorScale(GetConfigurationValue('room.zoom.enabled', true) ? getLogicalZoomScale() : zoomScale);");
        expect(source).toContain('return () => setIndicatorScale(null);');
    });

    it('tracks zoom changes triggered outside the toolbar', () => {
        expect(source).toContain('RoomEngineEvent.ROOM_ZOOMED');
        expect(source).toContain('updateZoomScale();');
        expect(source).toContain('useEffect(() => onRoomChange(), [roomSession?.roomId]);');
    });

    it('keeps the collapse handle mounted while the rail is collapsed', () => {
        expect(source).toContain("classNames('octane-room-tools-container', !isToolsOpen && 'is-collapsed')");
        expect(source.indexOf('room-tools-collapse-toggle')).toBeLessThan(source.indexOf('{isToolsOpen && ('));
        expect(source).not.toContain('initial={{ opacity: 0, x: -12 }}');
    });

    it('starts with the rail minimised', () => {
        expect(source).toContain('const [isToolsOpen, setIsToolsOpen] = useState<boolean>(false);');
    });

    it('folds the rail when a toolbar entry is clicked', () => {
        const toolbarItem = readFileSync(join(process.cwd(), 'src/components/toolbar/ToolbarItemView.tsx'), 'utf8');

        const toolbar = readFileSync(join(process.cwd(), 'src/components/toolbar/ToolbarView.tsx'), 'utf8');

        expect(toolbarItem).toContain("CreateLinkEvent('room-tools/collapse')");
        expect(toolbar).toMatch(/if \(isMeExpanded \|\| isProgressionExpanded\) CreateLinkEvent\('room-tools\/collapse'\);/);
        expect(source).toMatch(/action === 'collapse'\)\s*\{\s*setIsToolsOpen\(false\);/);
    });

    it('anchors the collapsed handle to the viewport edge', () => {
        expect(css).toMatch(/&\.is-collapsed\s*\{[^}]*width:\s*158px;/s);
        expect(css).toMatch(/&\.is-collapsed\s+\.room-tools-collapse-toggle\s*\{[^}]*transform:\s*translateY\(-50%\);/s);
    });

    it('names the collapse handle on phones only', () => {
        expect(source).toContain("aria-label={isHandheld ? localizeWithFallback('octane.handheld.room_tools.toggle', 'Room tools') : undefined}");
        expect(source).toContain('aria-expanded={isHandheld ? isToolsOpen : undefined}');
    });
});
