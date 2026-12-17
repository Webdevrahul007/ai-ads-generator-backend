import React from 'react';
import { Link } from '@tanstack/react-router';
import {
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowLeft,
  CheckCircle2,
  Download,
  Grid3X3,
  Image as ImageIcon,
  MousePointer2,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AdCrexLogo } from '../../../components/common';
import type { LayerAlignment } from '../../../lib/svgCanvasEditor';

interface EditorHeaderBarProps {
  title: string;
  ratio: string;
  returnTo: string;
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  showGrid: boolean;
  snapEnabled: boolean;
  isEditable: boolean;
  appliedRecently: boolean;
  uploadInputRef: React.RefObject<HTMLInputElement | null>;
  onUndo: () => void;
  onRedo: () => void;
  onAddLayer: (kind: 'text' | 'shape' | 'image') => void;
  onUploadAsset: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onExportSvg: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onDeleteSelected: () => void;
  onAlign: (alignment: LayerAlignment) => void;
  onApplyChanges: () => void;
}

export function EditorHeaderBar({
  title,
  ratio,
  returnTo,
  canUndo,
  canRedo,
  zoom,
  showGrid,
  snapEnabled,
  isEditable,
  appliedRecently,
  uploadInputRef,
  onUndo,
  onRedo,
  onAddLayer,
  onUploadAsset,
  onExportSvg,
  onZoomOut,
  onZoomIn,
  onToggleGrid,
  onToggleSnap,
  onDeleteSelected,
  onAlign,
  onApplyChanges,
}: EditorHeaderBarProps) {
  return (
    <>
      {/* Top App Bar */}
      <header className="bg-light-surface-card border-b border-light-outline-variant px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center shrink-0">
          <AdCrexLogo
            alt="AdCrex — Your Ultimate Ad Creation Hub"
            className="h-8 w-auto object-contain"
          />
        </Link>

        <div className="hidden md:flex items-center gap-2 rounded-full bg-light-surface-container border border-light-outline-variant px-3.5 py-1 font-body text-label-sm text-light-on-surface-variant">
          <span className="truncate max-w-[220px] text-light-on-surface font-medium">{title}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{ratio}</span>
          <span aria-hidden="true">·</span>
          <span>SVG Canvas</span>
        </div>

        <Link
          id="editor-back-link"
          to={returnTo}
          className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container border border-light-outline-variant px-4 py-1.5 font-body text-label-md text-light-on-surface hover:bg-pastel-yellow dark:hover:bg-[#FFE27A] dark:hover:text-[#131314] transition-colors shrink-0"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </Link>
      </header>

      {/* Secondary Editor Toolbar */}
      <div className="bg-light-surface border-b border-light-outline-variant px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Undo / Redo */}
          <button
            id="undo-btn"
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Undo2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            id="redo-btn"
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Redo2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="w-px h-5 bg-light-outline-variant mx-1" aria-hidden="true" />

          {/* Insert Tools */}
          <button
            id="add-text-layer-btn"
            type="button"
            onClick={() => onAddLayer('text')}
            aria-label="Add text layer"
            title="Add text layer"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface transition-colors"
          >
            <Type className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            id="add-shape-layer-btn"
            type="button"
            onClick={() => onAddLayer('shape')}
            aria-label="Add shape"
            title="Add shape"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface transition-colors"
          >
            <Square className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            id="add-image-layer-btn"
            type="button"
            onClick={() => onAddLayer('image')}
            aria-label="Add image"
            title="Add image sticker"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface transition-colors"
          >
            <ImageIcon className="w-4 h-4" aria-hidden="true" />
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            onChange={onUploadAsset}
            className="hidden"
          />
          <button
            id="upload-asset-btn"
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            aria-label="Upload asset"
            title="Upload image asset"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface transition-colors"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            id="export-svg-btn"
            type="button"
            onClick={onExportSvg}
            aria-label="Export SVG"
            title="Download SVG file"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="w-px h-5 bg-light-outline-variant mx-1" aria-hidden="true" />

          {/* Zoom & Canvas Guides */}
          <button
            id="zoom-out-btn"
            type="button"
            onClick={onZoomOut}
            aria-label="Zoom out"
            title="Zoom out"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface transition-colors"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            id="zoom-in-btn"
            type="button"
            onClick={onZoomIn}
            aria-label="Zoom in"
            title="Zoom in"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface transition-colors"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
          <span
            id="zoom-readout"
            className="px-2 font-body text-label-sm text-light-on-surface-variant tabular-nums"
          >
            {zoom}%
          </span>

          <button
            id="toggle-grid-btn"
            type="button"
            aria-pressed={showGrid}
            aria-label="Toggle canvas grid"
            title="Toggle canvas grid"
            onClick={onToggleGrid}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              showGrid
                ? 'bg-pastel-blue border border-light-primary text-light-on-surface dark:bg-[#22354D] dark:text-[#CFE3FF] dark:border-[#8DB8FF]'
                : 'hover:bg-light-surface-container text-light-on-surface-variant'
            }`}
          >
            <Grid3X3 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            id="toggle-snap-btn"
            type="button"
            aria-pressed={snapEnabled}
            aria-label="Snap to guides"
            title="Snap to guides"
            onClick={onToggleSnap}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              snapEnabled
                ? 'bg-light-surface-container border border-light-outline-variant text-light-on-surface'
                : 'hover:bg-light-surface-container text-light-on-surface-variant'
            }`}
          >
            <MousePointer2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            id="delete-layer-btn"
            type="button"
            onClick={onDeleteSelected}
            aria-label="Delete selected layer"
            title="Delete selected layer"
            className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
          <span
            className="hidden md:inline-block w-px h-5 bg-light-outline-variant mx-1"
            aria-hidden="true"
          />

          {/* Alignment */}
          <div className="hidden md:flex items-center gap-1">
            <button
              type="button"
              disabled={!isEditable}
              onClick={() => onAlign('top')}
              aria-label="Align top"
              title="Align top"
              className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 transition-colors"
            >
              <AlignVerticalJustifyStart className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!isEditable}
              onClick={() => onAlign('left')}
              aria-label="Align left"
              title="Align left"
              className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 transition-colors"
            >
              <AlignHorizontalJustifyStart className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!isEditable}
              onClick={() => onAlign('center')}
              aria-label="Align center"
              title="Align horizontal center"
              className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 transition-colors"
            >
              <AlignHorizontalJustifyCenter className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!isEditable}
              onClick={() => onAlign('right')}
              aria-label="Align right"
              title="Align right"
              className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 transition-colors"
            >
              <AlignHorizontalJustifyEnd className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!isEditable}
              onClick={() => onAlign('bottom')}
              aria-label="Align bottom"
              title="Align bottom"
              className="w-8 h-8 rounded-md hover:bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 transition-colors"
            >
              <AlignVerticalJustifyEnd className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <button
          id="apply-changes-btn"
          type="button"
          onClick={onApplyChanges}
          className="inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-body text-label-md transition-transform duration-state-change hover:-translate-y-0.5 shrink-0"
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span id="apply-changes-label">
            {appliedRecently ? 'Changes Applied' : 'Apply Changes'}
          </span>
        </button>
      </div>
    </>
  );
}
