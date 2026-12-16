import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(__dirname, 'InfoStandWidgetFurniView.tsx'), 'utf8').replace(/\s+/g, ' ');

describe('InfoStandWidgetFurniView image position editor', () => {
    it('closes when another furni is selected', () => {
        expect(source).toContain("const positionEditorFurni = avatarInfo ? `${avatarInfo.isWallItem ? 'wall' : 'floor'}:${avatarInfo.id}` : '';");
        expect(source).toContain('useEffect(() => { setShowPositionEditor(false); }, [positionEditorFurni]);');
    });

    it('mounts a new editor per furni, so its fields start from that furni', () => {
        expect(source).toContain('<ImagePositionEditorView key={positionEditorFurni}');
    });
});
