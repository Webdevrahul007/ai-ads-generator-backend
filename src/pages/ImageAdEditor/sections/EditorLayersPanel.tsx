import {
  BadgeCheck,
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Lock,
  LockOpen,
  Square,
  Type,
} from 'lucide-react';
import type { CanvasLayer } from '../../../lib/svgCanvasEditor';

interface EditorLayersPanelProps {
  layers: CanvasLayer[];
  selectedLayerId: string | undefined;
  onSelectLayer: (layerId: string) => void;
  onToggleVisibility: (layerId: string) => void;
  onToggleLock: (layerId: string) => void;
}

function getLayerIcon(kind: CanvasLayer['kind']) {
  switch (kind) {
    case 'badge':
      return BadgeCheck;
    case 'headline':
    case 'text':
      return Type;
    case 'shape':
      return Square;
    case 'image':
    case 'background':
    default:
      return ImageIcon;
  }
}

export function EditorLayersPanel({
  layers,
  selectedLayerId,
  onSelectLayer,
  onToggleVisibility,
  onToggleLock,
}: EditorLayersPanelProps) {
  return (
    <aside
      aria-label="Layers"
      className="lg:col-span-3 xl:col-span-2 bg-light-surface-card border-b lg:border-b-0 lg:border-r border-light-outline-variant p-4 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-light-on-surface" aria-hidden="true" />
          <h1 className="font-headline text-label-lg text-light-on-surface">Layers</h1>
        </div>
        <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
          {layers.length}
        </span>
      </div>

      <div data-testid="layers-list" className="flex flex-col gap-2">
        {layers.map((layer) => {
          const Icon = getLayerIcon(layer.kind);
          const isSelected = selectedLayerId === layer.id;

          return (
            <div
              key={layer.id}
              data-layer={layer.name}
              className={`layer-row w-full rounded-lg border px-2.5 py-2 flex items-center justify-between gap-1.5 transition-colors ${
                isSelected
                  ? 'bg-pastel-yellow border-light-primary text-light-on-surface dark:bg-[#FFE27A] dark:text-[#131314] dark:border-[#FFE27A]'
                  : 'bg-light-surface border-light-outline-variant text-light-on-surface hover:border-light-primary'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectLayer(layer.id)}
                aria-pressed={isSelected}
                className="flex items-center gap-2 min-w-0 flex-1 text-left"
              >
                <GripVertical
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isSelected
                      ? 'text-light-on-surface/70 dark:text-[#131314]/70'
                      : 'text-light-on-surface-variant'
                  }`}
                  aria-hidden="true"
                />
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span
                  className={`font-body text-label-md truncate ${
                    !layer.visible ? 'opacity-50 line-through' : ''
                  }`}
                >
                  {layer.name}
                </span>
              </button>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleVisibility(layer.id)}
                  aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`}
                  aria-pressed={layer.visible}
                  className={`w-6 h-6 rounded-sm flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'text-light-on-surface/80 hover:bg-black/10 dark:text-[#131314]/80'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container'
                  }`}
                >
                  {layer.visible ? (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLock(layer.id)}
                  aria-label={`${layer.locked ? 'Unlock' : 'Lock'} ${layer.name}`}
                  aria-pressed={layer.locked}
                  className={`w-6 h-6 rounded-sm flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'text-light-on-surface/80 hover:bg-black/10 dark:text-[#131314]/80'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container'
                  }`}
                >
                  {layer.locked ? (
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <LockOpen className="w-3.5 h-3.5 opacity-45" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
