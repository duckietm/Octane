export class DimmerFurnitureWidgetPresetItem {
    constructor(
        public id: number = 0,
        public type: number = 0,
        public color: number = 0,
        public light: number = 0,
        /** The room is coloured but its furniture lights are left unchanged (Polaris). */
        public keepLights: boolean = false
    ) {}
}
