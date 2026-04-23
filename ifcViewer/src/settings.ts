import { dataViewObjectsParser } from "powerbi-visuals-utils-dataviewutils";

export class VisualSettings extends dataViewObjectsParser {
    public ifcSettings: IfcSettings = new IfcSettings();
}

export class IfcSettings {
    public ifcUrl: string = "";
    public highlightColor: string = "#00aaff";
}