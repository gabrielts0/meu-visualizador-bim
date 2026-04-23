import { Color } from 'three';
import { IfcViewerAPI } from 'web-ifc-viewer';

console.log("1. Script iniciado!");

async function start() {
    try {
        const container = document.getElementById('viewer-container');
        if (!container) {
            console.error("ERRO: Não encontrei o viewer-container no HTML!");
            return;
        }

        const viewer = new IfcViewerAPI({ 
            container, 
            backgroundColor: new Color(0xffffff) 
        });

        console.log("2. Visualizador criado!");

        viewer.grid.setGrid();
        viewer.axes.setAxes();

        // 3. Configura o WASM (Crucial)
        await viewer.IFC.setWasmPath('/');
        console.log("3. Motor WASM configurado!");

        // 4. Carrega o arquivo
        console.log("4. Tentando baixar o arquivo IFC...");
        const model = await viewer.IFC.loadIfcUrl('/projeto.ifc');
        
        console.log("5. Arquivo lido com sucesso! Adicionando à cena...");
        viewer.context.items.ifcModels.push(model);

        // Cria um material de destaque (cor azul transparente)
        const highlightMaterial = new Color(0x00aaff);

        window.onmousemove = () => viewer.IFC.selector.prePickIfcItem();

        window.onclick = async () => {
    const result = await viewer.IFC.selector.pickIfcItem();
    if (!result) return;
    
    const { modelID, id } = result;
    const entity = await viewer.IFC.getProperties(modelID, id, false);
    
    const revitId = entity.Tag?.value;
    const elementName = entity.Name?.value;
    const elementType = entity.ObjectType?.value;
    
    console.log("Revit Element ID:", revitId);
    console.log("Name:", elementName);
    console.log("Type:", elementType);
    
    // For Power BI integration
    if (revitId) {
        // Option 1: PostMessage (if embedded in iframe)
        window.parent.postMessage({
            type: 'elementSelected',
            revitId: revitId,
            name: elementName,
            expressId: id
        }, '*');
        
        // Option 2: Update a global variable Power BI can read
        window.selectedElement = {
            revitId: revitId,
            name: elementName,
            type: elementType
        };
    }
};
        // 6. Enquadra a câmera
        viewer.context.ifcCamera.activeCamera.controls.fitToBox(model, true);
        
        console.log("FINAL: Tudo pronto!");

    } catch (error) {
        console.error("ERRO CRÍTICO durante a execução:", error);
    }
}

// Executa a função
start();

const urlParams = new URLSearchParams(window.location.search);
const idUrl = urlParams.get('id');

if (idUrl) {
    // Aguarda um pequeno tempo para garantir que o modelo carregou totalmente
    setTimeout(() => {
        window.selecionarPorRevitID(idUrl);
    }, 1000);
}
