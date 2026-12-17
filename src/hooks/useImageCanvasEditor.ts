import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MEDIA_URLS } from '../assets/mediaUrls';
import {
  alignLayerOnArtboard,
  clampZoom,
  createHistoryState,
  createInitialCanvasLayers,
  createNewCanvasLayer,
  getArtboardDimensions,
  pushHistory,
  redoHistory,
  reorderCanvasLayers,
  serializeArtboardToSvg,
  snapCoordinate,
  undoHistory,
  ZOOM_STEP,
  type CanvasLayer,
  type LayerAlignment,
} from '../lib/svgCanvasEditor';
import type { ResizeCorner } from '../pages/ImageAdEditor/sections/EditorSvgCanvas';
import { useAdCrexStore } from './useAdCrexStore';

interface DragSession {
  mode: 'move' | 'resize';
  layerId: string;
  corner?: ResizeCorner;
  startSvgX: number;
  startSvgY: number;
  originX: number;
  originY: number;
  originWidth: number;
  originHeight: number;
  initialLayers: CanvasLayer[];
  moved: boolean;
}

const SAMPLE_STICKER_IMAGES = [
  MEDIA_URLS.IMG_16,
  MEDIA_URLS.IMG_17,
  MEDIA_URLS.IMG_18,
  MEDIA_URLS.IMG_15,
];

export function useImageCanvasEditor() {
  const {
    imageEditorTarget,
    savedImageCanvasLayers,
    applyImageEditorChanges,
    showToast,
  } = useAdCrexStore();

  const artboard = useMemo(
    () => getArtboardDimensions(imageEditorTarget.ratio),
    [imageEditorTarget.ratio],
  );

  const [history, setHistory] = useState(() => {
    const restored = savedImageCanvasLayers[imageEditorTarget.id];
    const seedLayers =
      restored && restored.length > 0
        ? restored
        : createInitialCanvasLayers(imageEditorTarget);
    return createHistoryState(seedLayers);
  });

  const [selectedLayerId, setSelectedLayerId] = useState<string>(
    () => history.present[0]?.id ?? 'layer-brand-badge',
  );
  const [zoom, setZoom] = useState(100);
  const [showGrid, setShowGrid] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [appliedRecently, setAppliedRecently] = useState(false);
  const [createdCount, setCreatedCount] = useState(1);
  const [fillDraft, setFillDraft] = useState('');
  const [strokeDraft, setStrokeDraft] = useState('');
  const [snapGuides, setSnapGuides] = useState<{ v: boolean; h: boolean }>({
    v: false,
    h: false,
  });

  const svgRef = useRef<SVGSVGElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);

  useEffect(() => {
    const restored = savedImageCanvasLayers[imageEditorTarget.id];
    const seedLayers =
      restored && restored.length > 0
        ? restored
        : createInitialCanvasLayers(imageEditorTarget);
    setHistory(createHistoryState(seedLayers));
    setSelectedLayerId(seedLayers[0]?.id ?? 'layer-brand-badge');
    setZoom(100);
    setAppliedRecently(false);
  }, [imageEditorTarget.id, imageEditorTarget.ratio]);

  const layers = history.present;
  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? layers[0] ?? null,
    [layers, selectedLayerId],
  );

  useEffect(() => {
    if (!selectedLayer) return;
    setFillDraft(selectedLayer.fill.toUpperCase());
    setStrokeDraft(selectedLayer.stroke.toUpperCase());
  }, [selectedLayer?.id, selectedLayer?.fill, selectedLayer?.stroke]);

  const commitLayers = (updater: (prev: CanvasLayer[]) => CanvasLayer[]) => {
    setHistory((prev) => pushHistory(prev, updater(prev.present)));
  };

  const updateSelectedLayer = (patch: Partial<CanvasLayer>, recordHistory = true) => {
    if (!selectedLayer) return;
    if (selectedLayer.locked && !('locked' in patch) && !('visible' in patch)) {
      return;
    }
    const applyPatch = (list: CanvasLayer[]) =>
      list.map((layer) => (layer.id === selectedLayer.id ? { ...layer, ...patch } : layer));

    if (recordHistory) {
      commitLayers(applyPatch);
    } else {
      setHistory((prev) => ({ ...prev, present: applyPatch(prev.present) }));
    }
  };

  const handleUndo = () => {
    setHistory((prev) => {
      const next = undoHistory(prev);
      if (!next.present.some((l) => l.id === selectedLayerId) && next.present[0]) {
        setSelectedLayerId(next.present[0].id);
      }
      return next;
    });
  };

  const handleRedo = () => {
    setHistory((prev) => {
      const next = redoHistory(prev);
      const restoredLayer = next.present.find(
        (l) => !prev.present.some((existing) => existing.id === l.id),
      );
      if (restoredLayer) {
        setSelectedLayerId(restoredLayer.id);
      } else if (!next.present.some((l) => l.id === selectedLayerId) && next.present[0]) {
        setSelectedLayerId(next.present[0].id);
      }
      return next;
    });
  };

  const handleAddLayer = (
    kind: 'text' | 'shape' | 'image',
    customImage?: { src: string; name: string },
  ) => {
    const fallbackSrc = SAMPLE_STICKER_IMAGES[(createdCount - 1) % SAMPLE_STICKER_IMAGES.length];
    const newLayer = createNewCanvasLayer(kind, artboard, createdCount, {
      imageSrc: kind === 'image' ? (customImage?.src ?? fallbackSrc) : undefined,
      name: customImage?.name,
    });
    setCreatedCount((c) => c + 1);
    commitLayers((prev) => [newLayer, ...prev]);
    setSelectedLayerId(newLayer.id);
    showToast(`Added ${newLayer.name} layer`);
  };

  const handleUploadAsset = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 22) || 'Uploaded Asset';
        handleAddLayer('image', { src: reader.result, name: cleanName });
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleDeleteSelected = () => {
    if (!selectedLayer) return;
    if (selectedLayer.kind === 'background') {
      showToast('Background layer cannot be deleted—toggle visibility instead');
      return;
    }
    if (selectedLayer.locked) {
      showToast(`Unlock "${selectedLayer.name}" before deleting`);
      return;
    }
    const deletedName = selectedLayer.name;
    const remaining = layers.filter((l) => l.id !== selectedLayer.id);
    commitLayers(() => remaining);
    setSelectedLayerId(remaining[0]?.id ?? '');
    showToast(`Deleted "${deletedName}" layer`);
  };

  const handleAlign = (alignment: LayerAlignment) => {
    if (!selectedLayer || selectedLayer.locked) return;
    commitLayers((prev) =>
      prev.map((layer) =>
        layer.id === selectedLayer.id ? alignLayerOnArtboard(layer, artboard, alignment) : layer,
      ),
    );
  };

  const handleReorder = (direction: 'up' | 'down') => {
    if (!selectedLayer || selectedLayer.kind === 'background') return;
    commitLayers((prev) => reorderCanvasLayers(prev, selectedLayer.id, direction));
  };

  const handleToggleLayerVisibility = (layerId: string) => {
    commitLayers((prev) =>
      prev.map((layer) => (layer.id === layerId ? { ...layer, visible: !layer.visible } : layer)),
    );
  };

  const handleToggleLayerLock = (layerId: string) => {
    commitLayers((prev) =>
      prev.map((layer) => (layer.id === layerId ? { ...layer, locked: !layer.locked } : layer)),
    );
  };

  const handleExportSvg = () => {
    const svgMarkup = serializeArtboardToSvg(artboard, layers);
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = imageEditorTarget.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.download = `${slug || 'adcrex-image-ad'}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported "${imageEditorTarget.title}" as vector SVG`);
  };

  const handleApplyChanges = () => {
    const headlineLayer = layers.find((l) => l.kind === 'headline');
    const badgeLayer = layers.find((l) => l.kind === 'badge');
    const svgMarkup = serializeArtboardToSvg(artboard, layers);
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;

    applyImageEditorChanges({
      adId: imageEditorTarget.id,
      layers,
      headline: headlineLayer?.text ?? imageEditorTarget.headline,
      brand: badgeLayer?.text ?? imageEditorTarget.brand,
      renderedSvgDataUrl: svgDataUrl,
    });
    setAppliedRecently(true);
    showToast(`Applied canvas changes to "${imageEditorTarget.title}"`);
    window.setTimeout(() => setAppliedRecently(false), 1600);
  };

  const clientToSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * artboard.width,
      y: ((clientY - rect.top) / rect.height) * artboard.height,
    };
  };

  const handleLayerPointerDown = (event: React.PointerEvent<SVGGElement>, layer: CanvasLayer) => {
    event.stopPropagation();
    setSelectedLayerId(layer.id);
    if (layer.locked) return;
    const point = clientToSvgCoords(event.clientX, event.clientY);
    dragRef.current = {
      mode: 'move',
      layerId: layer.id,
      startSvgX: point.x,
      startSvgY: point.y,
      originX: layer.x,
      originY: layer.y,
      originWidth: layer.width,
      originHeight: layer.height,
      initialLayers: layers,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleResizePointerDown = (
    event: React.PointerEvent<SVGRectElement>,
    layer: CanvasLayer,
    corner: ResizeCorner,
  ) => {
    event.stopPropagation();
    if (layer.locked) return;
    const point = clientToSvgCoords(event.clientX, event.clientY);
    dragRef.current = {
      mode: 'resize',
      layerId: layer.id,
      corner,
      startSvgX: point.x,
      startSvgY: point.y,
      originX: layer.x,
      originY: layer.y,
      originWidth: layer.width,
      originHeight: layer.height,
      initialLayers: layers,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleSvgPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const session = dragRef.current;
    if (!session) return;
    const point = clientToSvgCoords(event.clientX, event.clientY);
    const dx = point.x - session.startSvgX;
    const dy = point.y - session.startSvgY;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) session.moved = true;

    if (session.mode === 'move') {
      let nextX = snapCoordinate(session.originX + dx, snapEnabled, 8);
      let nextY = snapCoordinate(session.originY + dy, snapEnabled, 8);
      let centerV = false;
      let centerH = false;

      if (snapEnabled) {
        const centeredX = Math.round((artboard.width - session.originWidth) / 2);
        const centeredY = Math.round((artboard.height - session.originHeight) / 2);
        if (Math.abs(nextX - centeredX) <= 10) {
          nextX = centeredX;
          centerV = true;
        }
        if (Math.abs(nextY - centeredY) <= 10) {
          nextY = centeredY;
          centerH = true;
        }
      }

      setSnapGuides({ v: centerV, h: centerH });
      setHistory((prev) => ({
        ...prev,
        present: prev.present.map((l) =>
          l.id === session.layerId ? { ...l, x: nextX, y: nextY } : l,
        ),
      }));
    } else if (session.mode === 'resize' && session.corner) {
      const minW = 36;
      const minH = 26;
      let nextX = session.originX;
      let nextY = session.originY;
      let nextW = session.originWidth;
      let nextH = session.originHeight;

      if (session.corner.includes('e')) {
        nextW = Math.max(minW, snapCoordinate(session.originWidth + dx, snapEnabled, 4));
      }
      if (session.corner.includes('s')) {
        nextH = Math.max(minH, snapCoordinate(session.originHeight + dy, snapEnabled, 4));
      }
      if (session.corner.includes('w')) {
        const proposedW = Math.max(minW, snapCoordinate(session.originWidth - dx, snapEnabled, 4));
        nextX = session.originX + (session.originWidth - proposedW);
        nextW = proposedW;
      }
      if (session.corner.includes('n')) {
        const proposedH = Math.max(minH, snapCoordinate(session.originHeight - dy, snapEnabled, 4));
        nextY = session.originY + (session.originHeight - proposedH);
        nextH = proposedH;
      }

      setHistory((prev) => ({
        ...prev,
        present: prev.present.map((l) =>
          l.id === session.layerId
            ? { ...l, x: nextX, y: nextY, width: nextW, height: nextH }
            : l,
        ),
      }));
    }
  };

  const handleSvgPointerUp = () => {
    const session = dragRef.current;
    if (!session) return;
    dragRef.current = null;
    setSnapGuides({ v: false, h: false });
    if (session.moved) {
      setHistory((prev) => ({
        past: [...prev.past, session.initialLayers].slice(-40),
        present: prev.present,
        future: [],
      }));
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) handleRedo();
        else handleUndo();
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const renderOrderLayers = useMemo(() => [...layers].reverse(), [layers]);
  const isEditable = Boolean(selectedLayer && !selectedLayer.locked);
  const canMoveUp =
    Boolean(selectedLayer) &&
    selectedLayer?.kind !== 'background' &&
    layers.findIndex((l) => l.id === selectedLayer?.id) > 0;
  const canMoveDown = (() => {
    if (!selectedLayer || selectedLayer.kind === 'background') return false;
    const idx = layers.findIndex((l) => l.id === selectedLayer.id);
    return idx !== -1 && idx < layers.length - 1 && layers[idx + 1]?.kind !== 'background';
  })();

  return {
    imageEditorTarget,
    artboard,
    layers,
    renderOrderLayers,
    selectedLayer,
    setSelectedLayerId,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    zoom,
    zoomOut: () => setZoom((z) => clampZoom(z - ZOOM_STEP)),
    zoomIn: () => setZoom((z) => clampZoom(z + ZOOM_STEP)),
    showGrid,
    toggleGrid: () => setShowGrid((v) => !v),
    snapEnabled,
    toggleSnap: () => setSnapEnabled((v) => !v),
    appliedRecently,
    fillDraft,
    setFillDraft,
    strokeDraft,
    setStrokeDraft,
    snapGuides,
    svgRef,
    uploadInputRef,
    isEditable,
    canMoveUp,
    canMoveDown,
    commitHistorySnapshot: () => commitLayers((prev) => prev.map((l) => ({ ...l }))),
    updateSelectedLayer,
    handleUndo,
    handleRedo,
    handleAddLayer,
    handleUploadAsset,
    handleDeleteSelected,
    handleAlign,
    handleReorder,
    handleToggleLayerVisibility,
    handleToggleLayerLock,
    handleExportSvg,
    handleApplyChanges,
    handleLayerPointerDown,
    handleResizePointerDown,
    handleSvgPointerMove,
    handleSvgPointerUp,
  };
}
