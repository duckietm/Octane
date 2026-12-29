import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('floor plan error notification', () => {
    const source = readFileSync(join(process.cwd(), 'src/hooks/notification/useNotification.ts'), 'utf8');

    it('shows the message as the server wrote it, its position and numbers included', () => {
        expect(source).not.toContain('replace(/[^a-zA-Z._ ]/g');
    });

    it('has a text of its own when the server sent none', () => {
        expect(source).toContain("if (type === 'floorplan_editor.error' && !options.get('message'))");
        expect(source).toContain("'${notification.floorplan_editor.error.message.general}'");
    });
});
