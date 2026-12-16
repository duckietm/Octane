import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(join(__dirname, 'InfoStandWidgetFurniView.tsx'), 'utf8').replace(/\s+/g, ' ');

describe('InfoStandWidgetFurniView image position editor', () => {
    it('closes when another furni is selected', () => {
        // Matched as a pattern rather than a string: the line being pinned contains ${...}, which inside a string
        // literal reads as a template placeholder that was meant to be interpolated.
        expect(source).toMatch(/const positionEditorFurni = avatarInfo \? `\$\{avatarInfo\.isWallItem \? 'wall' : 'floor'\}:\$\{avatarInfo\.id\}` : '';/);
        // Adjusted while rendering rather than in an effect: the editor is never painted once against the furni it
        // does not belong to. The open flag lives here, so keying the editor below is not enough on its own.
        expect(source).toContain('if (editorFurni !== positionEditorFurni) { setEditorFurni(positionEditorFurni); setShowPositionEditor(false); }');
    });

    it('mounts a new editor per furni, so its fields start from that furni', () => {
        expect(source).toContain('<ImagePositionEditorView key={positionEditorFurni}');
    });
});
