import powerbi from "powerbi-visuals-api";
import { VisualSettings } from "./settings";
import { Color, MeshLambertMaterial } from "three";
import { IfcViewerAPI } from "web-ifc-viewer";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import ISelectionManager = powerbi.extensibility.ISelectionManager;
import ISelectionId = powerbi.visuals.ISelectionId;

export class Visual implements IVisual {
    private container: HTMLElement;
    private viewer: IfcViewerAPI | null = null;
    private settings: VisualSettings;
    private selectionManager: ISelectionManager;
    private host: powerbi.extensibility.visual.IVisualHost;
    
    // Map Revit IDs to Express IDs and selection IDs
    private revitToExpressMap: Map<string, number> = new Map();
    private revitToSelectionId: Map<string, ISelectionId> = new Map();
    private currentModelID: number | null = null;
    private loadedIfcUrl: string = "";

    constructor(options: VisualConstructorOptions) {
        this.host = options.host;
        this.selectionManager = options.host.createSelectionManager();
        
        // Create container
        this.container = document.createElement("div");
        this.container.id = "ifc-viewer-container";
        this.container.style.width = "100%";
        this.container.style.height = "100%";
        options.element.appendChild(this.container);
    }

    public async update(options: VisualUpdateOptions) {
        this.settings = VisualSettings.parse<VisualSettings>(
            options.dataViews[0]
        );

        const ifcUrl = this.settings.ifcSettings.ifcUrl;
        
        // Load IFC if URL changed
        if (ifcUrl && ifcUrl !== this.loadedIfcUrl) {
            await this.loadIfc(ifcUrl);
            this.loadedIfcUrl = ifcUrl;
        }

        // Process data from Power BI
        this.processDataView(options.dataViews[0]);
        
        // Highlight elements based on Power BI selection
        this.highlightFromPowerBI(options);
    }

    private async loadIfc(url: string) {
        try {
            // Clean up existing viewer
            if (this.viewer) {
                this.viewer.dispose();
            }

            this.viewer = new IfcViewerAPI({
                container: this.container,
                backgroundColor: new Color(0xffffff)
            });

            this.viewer.grid.setGrid();
            this.viewer.axes.setAxes();
            
            await this.viewer.IFC.setWasmPath("https://unpkg.com/web-ifc@0.0.44/");
            
            const model = await this.viewer.IFC.loadIfcUrl(url);
            this.currentModelID = model.modelID;
            
            // Build the Revit ID to Express ID map
            await this.buildRevitIdMap(model.modelID);
            
            // Fit camera
            this.viewer.context.ifcCamera.activeCamera.controls.fitToBox(model, true);
            
            // Setup click handler
            this.setupClickHandler();
            
        } catch (error) {
            console.error("Failed to load IFC:", error);
        }
    }

    private async buildRevitIdMap(modelID: number) {
        if (!this.viewer) return;
        
        this.revitToExpressMap.clear();
        
        // Get all spatial structure elements
        const ifcManager = this.viewer.IFC.loader.ifcManager;
        const allItems = await ifcManager.getAllItemsOfType(modelID, 0, false);
        
        // This is simplified - in practice you'd iterate through all elements
        // For now, the map gets built as users click elements
    }

    private setupClickHandler() {
        if (!this.viewer) return;

        this.container.onmousemove = () => {
            this.viewer?.IFC.selector.prePickIfcItem();
        };

        this.container.onclick = async () => {
            const result = await this.viewer?.IFC.selector.pickIfcItem();
            if (!result || this.currentModelID === null) return;

            const { modelID, id } = result;
            const entity = await this.viewer!.IFC.getProperties(modelID, id, false);
            const revitId = entity.Tag?.value;

            if (revitId) {
                // Store mapping
                this.revitToExpressMap.set(revitId, id);
                
                // Get the selection ID for this Revit ID
                const selectionId = this.revitToSelectionId.get(revitId);
                
                if (selectionId) {
                    // Tell Power BI this element was selected
                    this.selectionManager.select(selectionId);
                } else {
                    // Clear selection if element not in data
                    this.selectionManager.clear();
                }

                console.log("Selected Revit ID:", revitId);
            }
        };
    }

    private processDataView(dataView: powerbi.DataView) {
        this.revitToSelectionId.clear();
        
        if (!dataView?.categorical?.categories?.[0]) return;

        const categories = dataView.categorical.categories[0];
        const values = categories.values;

        for (let i = 0; i < values.length; i++) {
            const revitId = String(values[i]);
            
            // Create selection ID for each Revit ID
            const selectionId = this.host.createSelectionIdBuilder()
                .withCategory(categories, i)
                .createSelectionId();
            
            this.revitToSelectionId.set(revitId, selectionId);
        }
    }

    private highlightFromPowerBI(options: VisualUpdateOptions) {
        if (!this.viewer || this.currentModelID === null) return;

        // Check if there's an active selection in Power BI
        const hasSelection = options.dataViews[0]?.categorical?.categories?.[0]?.objects;
        
        if (!hasSelection) {
            // No selection - reset all highlights
            this.viewer.IFC.selector.unpickIfcItems();
            return;
        }

        // Get selected Revit IDs and highlight them
        // This requires tracking which items are selected in Power BI
        // Implementation depends on your specific filtering needs
    }

    public destroy() {
        if (this.viewer) {
            this.viewer.dispose();
        }
    }
}