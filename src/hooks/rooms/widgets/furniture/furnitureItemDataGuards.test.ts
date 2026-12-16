import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(join(process.cwd(), 'src/hooks/rooms/widgets/furniture', file), 'utf8');

describe('furniture widgets with text item data', () => {
    it('treat a missing stickie text as empty instead of reading its length', () => {
        expect(read('useFurnitureStickieWidget.ts')).toContain("getValue<string>(RoomObjectVariable.FURNITURE_ITEMDATA) ?? '';");
    });

    it('treat missing trophy data as empty instead of cutting it', () => {
        expect(read('useFurnitureTrophyWidget.ts')).toContain("getValue<string>(RoomObjectVariable.FURNITURE_DATA) ?? '';");
    });
});
