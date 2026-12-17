import { useImageCanvasEditor } from '../hooks/useImageCanvasEditor';
import { EditorHeaderBar } from './ImageAdEditor/sections/EditorHeaderBar';
import { EditorLayersPanel } from './ImageAdEditor/sections/EditorLayersPanel';
import { EditorPropertiesPanel } from './ImageAdEditor/sections/EditorPropertiesPanel';
import { EditorSvgCanvas } from './ImageAdEditor/sections/EditorSvgCanvas';

export function ImageAdEditorPage() {
  const editor = useImageCanvasEditor();

  return (
    <div
      id="image-ad-svg-editor"
      className="min-h-screen flex flex-col overflow-x-clip bg-light-surface text-light-on-surface"
    >
      <EditorHeaderBar
        title={editor.imageEditorTarget.title}
        ratio={editor.artboard.ratio}
        returnTo={editor.imageEditorTarget.returnTo}
        canUndo={editor.canUndo}
        canRedo={editor.canRedo}
        zoom={editor.zoom}
        showGrid={editor.showGrid}
        snapEnabled={editor.snapEnabled}
        isEditable={editor.isEditable}
        appliedRecently={editor.appliedRecently}
        uploadInputRef={editor.uploadInputRef}
        onUndo={editor.handleUndo}
        onRedo={editor.handleRedo}
        onAddLayer={(kind) => editor.handleAddLayer(kind)}
        onUploadAsset={editor.handleUploadAsset}
        onExportSvg={editor.handleExportSvg}
        onZoomOut={editor.zoomOut}
        onZoomIn={editor.zoomIn}
        onToggleGrid={editor.toggleGrid}
        onToggleSnap={editor.toggleSnap}
        onDeleteSelected={editor.handleDeleteSelected}
        onAlign={editor.handleAlign}
        onApplyChanges={editor.handleApplyChanges}
      />

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        <EditorLayersPanel
          layers={editor.layers}
          selectedLayerId={editor.selectedLayer?.id}
          onSelectLayer={editor.setSelectedLayerId}
          onToggleVisibility={editor.handleToggleLayerVisibility}
          onToggleLock={editor.handleToggleLayerLock}
        />

        <EditorSvgCanvas
          svgRef={editor.svgRef}
          artboard={editor.artboard}
          zoom={editor.zoom}
          renderOrderLayers={editor.renderOrderLayers}
          selectedLayer={editor.selectedLayer}
          showGrid={editor.showGrid}
          snapGuides={editor.snapGuides}
          onLayerPointerDown={editor.handleLayerPointerDown}
          onResizePointerDown={editor.handleResizePointerDown}
          onSvgPointerMove={editor.handleSvgPointerMove}
          onSvgPointerUp={editor.handleSvgPointerUp}
        />

        <EditorPropertiesPanel
          selectedLayer={editor.selectedLayer}
          isEditable={editor.isEditable}
          canMoveUp={editor.canMoveUp}
          canMoveDown={editor.canMoveDown}
          fillDraft={editor.fillDraft}
          strokeDraft={editor.strokeDraft}
          onFillDraftChange={editor.setFillDraft}
          onStrokeDraftChange={editor.setStrokeDraft}
          onReorder={editor.handleReorder}
          onToggleLock={editor.handleToggleLayerLock}
          onUpdateLayer={editor.updateSelectedLayer}
          onCommitHistorySnapshot={editor.commitHistorySnapshot}
        />
      </div>
    </div>
  );
}
