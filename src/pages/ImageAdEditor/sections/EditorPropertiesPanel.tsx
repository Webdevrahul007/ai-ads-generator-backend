import { ArrowDown, ArrowUp } from 'lucide-react';
import { normalizeHexColor, type CanvasLayer } from '../../../lib/svgCanvasEditor';

interface EditorPropertiesPanelProps {
  selectedLayer: CanvasLayer | null;
  isEditable: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  fillDraft: string;
  strokeDraft: string;
  onFillDraftChange: (value: string) => void;
  onStrokeDraftChange: (value: string) => void;
  onReorder: (direction: 'up' | 'down') => void;
  onToggleLock: (layerId: string) => void;
  onUpdateLayer: (patch: Partial<CanvasLayer>, recordHistory?: boolean) => void;
  onCommitHistorySnapshot: () => void;
}

export function EditorPropertiesPanel({
  selectedLayer,
  isEditable,
  canMoveUp,
  canMoveDown,
  fillDraft,
  strokeDraft,
  onFillDraftChange,
  onStrokeDraftChange,
  onReorder,
  onToggleLock,
  onUpdateLayer,
  onCommitHistorySnapshot,
}: EditorPropertiesPanelProps) {
  return (
    <aside
      aria-label="Properties"
      className="lg:col-span-3 xl:col-span-3 bg-light-surface-card border-t lg:border-t-0 lg:border-l border-light-outline-variant p-5 flex flex-col gap-5"
    >
      <div className="pb-3 border-b border-light-outline-variant flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-headline text-label-lg text-light-on-surface">Properties</h2>
          <span
            id="prop-selected-name"
            className="block font-body text-label-sm text-light-on-surface-variant truncate"
          >
            {selectedLayer?.name ?? 'No layer selected'}
          </span>
        </div>

        {selectedLayer && selectedLayer.kind !== 'background' && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={() => onReorder('up')}
              aria-label="Bring layer forward"
              title="Bring layer forward"
              className="w-7 h-7 rounded-md bg-light-surface border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 transition-colors"
            >
              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={() => onReorder('down')}
              aria-label="Send layer backward"
              title="Send layer backward"
              className="w-7 h-7 rounded-md bg-light-surface border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 transition-colors"
            >
              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {selectedLayer?.locked && (
        <div className="rounded-md bg-light-surface-container border border-light-outline-variant px-3 py-2 flex items-center justify-between gap-2">
          <span className="font-body text-label-sm text-light-on-surface-variant">
            Layer is locked
          </span>
          <button
            type="button"
            onClick={() => onToggleLock(selectedLayer.id)}
            className="rounded-full bg-light-surface-card border border-light-outline-variant px-2.5 py-0.5 font-body text-label-sm text-light-on-surface hover:bg-pastel-yellow transition-colors"
          >
            Unlock
          </button>
        </div>
      )}

      {/* TEXT CONTENT (for badge, headline, text layers) */}
      {selectedLayer &&
        (selectedLayer.kind === 'badge' ||
          selectedLayer.kind === 'headline' ||
          selectedLayer.kind === 'text') && (
          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              Text
            </span>
            <input
              id="prop-text-input"
              type="text"
              disabled={!isEditable}
              value={selectedLayer.text ?? ''}
              onChange={(e) => onUpdateLayer({ text: e.target.value })}
              className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3 py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none disabled:opacity-50"
            />
          </label>
        )}

      {/* TRANSFORM */}
      {selectedLayer && (
        <div className="flex flex-col gap-3">
          <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Transform
          </span>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface-variant">X</span>
              <input
                id="prop-x-input"
                type="number"
                disabled={!isEditable}
                value={Math.round(selectedLayer.x)}
                onChange={(e) => onUpdateLayer({ x: Number(e.target.value) || 0 })}
                className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3 py-1.5 font-body text-body-sm text-light-on-surface tabular-nums focus:border-light-primary focus:outline-none disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface-variant">Y</span>
              <input
                id="prop-y-input"
                type="number"
                disabled={!isEditable}
                value={Math.round(selectedLayer.y)}
                onChange={(e) => onUpdateLayer({ y: Number(e.target.value) || 0 })}
                className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3 py-1.5 font-body text-body-sm text-light-on-surface tabular-nums focus:border-light-primary focus:outline-none disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface-variant">Width</span>
              <input
                id="prop-width-input"
                type="number"
                min={24}
                disabled={!isEditable}
                value={Math.round(selectedLayer.width)}
                onChange={(e) =>
                  onUpdateLayer({
                    width: Math.max(24, Number(e.target.value) || 24),
                  })
                }
                className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3 py-1.5 font-body text-body-sm text-light-on-surface tabular-nums focus:border-light-primary focus:outline-none disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface-variant">Height</span>
              <input
                id="prop-height-input"
                type="number"
                min={20}
                disabled={!isEditable}
                value={Math.round(selectedLayer.height)}
                onChange={(e) =>
                  onUpdateLayer({
                    height: Math.max(20, Number(e.target.value) || 20),
                  })
                }
                className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3 py-1.5 font-body text-body-sm text-light-on-surface tabular-nums focus:border-light-primary focus:outline-none disabled:opacity-50"
              />
            </label>
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="rotation-slider"
                className="font-body text-label-sm text-light-on-surface-variant"
              >
                Rotation
              </label>
              <span
                id="rotation-val"
                className="font-body text-label-sm text-light-on-surface tabular-nums"
              >
                {selectedLayer.rotation}°
              </span>
            </div>
            <input
              id="rotation-slider"
              type="range"
              min={-180}
              max={180}
              disabled={!isEditable}
              value={selectedLayer.rotation}
              onChange={(e) => onUpdateLayer({ rotation: Number(e.target.value) }, false)}
              onPointerUp={onCommitHistorySnapshot}
              className="w-full accent-light-primary disabled:opacity-50"
            />
          </div>
        </div>
      )}

      {/* APPEARANCE */}
      {selectedLayer && (
        <div className="flex flex-col gap-3 pt-3 border-t border-light-outline-variant">
          <span className="font-body text-label-sm text-light-on-surface-variant uppercase tracking-wider">
            Appearance
          </span>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="opacity-slider"
                className="font-body text-label-sm text-light-on-surface-variant"
              >
                Opacity
              </label>
              <span
                id="opacity-val"
                className="font-body text-label-sm text-light-on-surface tabular-nums"
              >
                {selectedLayer.opacity}%
              </span>
            </div>
            <input
              id="opacity-slider"
              type="range"
              min={10}
              max={100}
              disabled={!isEditable}
              value={selectedLayer.opacity}
              onChange={(e) => onUpdateLayer({ opacity: Number(e.target.value) }, false)}
              onPointerUp={onCommitHistorySnapshot}
              className="w-full accent-light-primary disabled:opacity-50"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="fill-hex-input"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Fill
            </label>
            <div className="flex items-center gap-2.5 rounded-md bg-light-surface border border-light-outline-variant px-3 py-1.5">
              <label className="relative w-5 h-5 rounded-sm border border-light-outline-variant shrink-0 overflow-hidden cursor-pointer">
                <span
                  className="block w-full h-full"
                  style={{ backgroundColor: selectedLayer.fill }}
                />
                <input
                  type="color"
                  aria-label="Pick fill color"
                  disabled={!isEditable}
                  value={selectedLayer.fill}
                  onChange={(e) => onUpdateLayer({ fill: e.target.value.toUpperCase() })}
                  className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                />
              </label>
              <input
                id="fill-hex-input"
                type="text"
                disabled={!isEditable}
                value={fillDraft}
                onChange={(e) => onFillDraftChange(e.target.value)}
                onBlur={() => {
                  const nextHex = normalizeHexColor(fillDraft, selectedLayer.fill);
                  onFillDraftChange(nextHex);
                  if (nextHex !== selectedLayer.fill) {
                    onUpdateLayer({ fill: nextHex });
                  }
                }}
                className="w-full bg-transparent border-0 p-0 font-body text-body-sm text-light-on-surface tabular-nums focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="stroke-hex-input"
              className="font-body text-label-sm text-light-on-surface-variant"
            >
              Stroke
            </label>
            <div className="flex items-center gap-2.5 rounded-md bg-light-surface border border-light-outline-variant px-3 py-1.5">
              <label className="relative w-5 h-5 rounded-sm border border-light-outline-variant shrink-0 overflow-hidden cursor-pointer">
                <span
                  className="block w-full h-full"
                  style={{ backgroundColor: selectedLayer.stroke }}
                />
                <input
                  type="color"
                  aria-label="Pick stroke color"
                  disabled={!isEditable}
                  value={selectedLayer.stroke}
                  onChange={(e) => onUpdateLayer({ stroke: e.target.value.toUpperCase() })}
                  className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                />
              </label>
              <input
                id="stroke-hex-input"
                type="text"
                disabled={!isEditable}
                value={strokeDraft}
                onChange={(e) => onStrokeDraftChange(e.target.value)}
                onBlur={() => {
                  const nextHex = normalizeHexColor(strokeDraft, selectedLayer.stroke);
                  onStrokeDraftChange(nextHex);
                  if (nextHex !== selectedLayer.stroke) {
                    onUpdateLayer({ stroke: nextHex });
                  }
                }}
                className="w-full bg-transparent border-0 p-0 font-body text-body-sm text-light-on-surface tabular-nums focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Stroke width
            </span>
            <input
              id="stroke-width-input"
              type="number"
              min={0}
              max={12}
              disabled={!isEditable}
              value={selectedLayer.strokeWidth}
              onChange={(e) =>
                onUpdateLayer({
                  strokeWidth: Math.max(0, Math.min(12, Number(e.target.value) || 0)),
                })
              }
              className="w-full rounded-md bg-light-surface border border-light-outline-variant px-3 py-1.5 font-body text-body-sm text-light-on-surface tabular-nums focus:border-light-primary focus:outline-none disabled:opacity-50"
            />
          </label>
        </div>
      )}
    </aside>
  );
}
