export type CanvasLayerKind = 'badge' | 'headline' | 'text' | 'shape' | 'image' | 'background';

export type LayerAlignment = 'top' | 'left' | 'center' | 'right' | 'bottom';

export interface ArtboardDimensions {
  width: number;
  height: number;
  ratio: string;
}

export interface CanvasLayer {
  id: string;
  name: string;
  kind: CanvasLayerKind;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number; // 10..100
  fill: string;
  stroke: string;
  strokeWidth: number;
  textColor?: string;
  text?: string;
  fontSize?: number;
  borderRadius?: number;
  imageSrc?: string;
  visible: boolean;
  locked: boolean;
}

export interface ImageEditorSeed {
  id: string;
  title: string;
  brand: string;
  image: string;
  ratio: string;
  headline: string;
  primaryCopy: string;
  returnTo: string;
}

export interface CanvasHistoryState {
  past: CanvasLayer[][];
  present: CanvasLayer[];
  future: CanvasLayer[][];
}

export const ZOOM_MIN = 50;
export const ZOOM_MAX = 200;
export const ZOOM_STEP = 10;

export function getArtboardDimensions(ratio: string): ArtboardDimensions {
  switch (ratio) {
    case '4:5':
      return { width: 440, height: 550, ratio: '4:5' };
    case '9:16':
      return { width: 360, height: 640, ratio: '9:16' };
    case '2:3':
      return { width: 400, height: 600, ratio: '2:3' };
    case '16:9':
      return { width: 640, height: 360, ratio: '16:9' };
    case '4:3':
      return { width: 520, height: 390, ratio: '4:3' };
    case '1:1':
    default:
      return { width: 460, height: 460, ratio: '1:1' };
  }
}

export function createInitialCanvasLayers(seed: ImageEditorSeed): CanvasLayer[] {
  const { width, height } = getArtboardDimensions(seed.ratio);
  const headlineHeight = 56;

  // Ordered top-most in Layers panel first (rendered bottom-to-top on SVG)
  return [
    {
      id: 'layer-brand-badge',
      name: 'Brand Badge',
      kind: 'badge',
      x: 24,
      y: 24,
      width: 124,
      height: 40,
      rotation: 0,
      opacity: 100,
      fill: '#FFE27A',
      stroke: '#141414',
      strokeWidth: 2,
      textColor: '#141414',
      text: seed.brand || 'Velo Nord',
      fontSize: 14,
      borderRadius: 12,
      visible: true,
      locked: false,
    },
    {
      id: 'layer-headline-banner',
      name: 'Headline',
      kind: 'headline',
      x: 0,
      y: height - headlineHeight,
      width,
      height: headlineHeight,
      rotation: 0,
      opacity: 88,
      fill: '#141414',
      stroke: '#141414',
      strokeWidth: 0,
      textColor: '#FFFFFF',
      text: seed.headline || '48-Mile Range. 24-lb Frame.',
      fontSize: 20,
      borderRadius: 0,
      visible: true,
      locked: false,
    },
    {
      id: 'layer-background',
      name: 'Background',
      kind: 'background',
      x: 0,
      y: 0,
      width,
      height,
      rotation: 0,
      opacity: 100,
      fill: '#FAF8F4',
      stroke: '#E2DDD4',
      strokeWidth: 0,
      imageSrc: seed.image,
      borderRadius: 0,
      visible: true,
      locked: true,
    },
  ];
}

export function clampZoom(zoom: number): number {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(zoom)));
}

export function snapCoordinate(value: number, enabled: boolean, step = 8): number {
  const rounded = Math.round(value);
  if (!enabled || step <= 1) return rounded;
  return Math.round(rounded / step) * step;
}

export function alignLayerOnArtboard(
  layer: CanvasLayer,
  artboard: ArtboardDimensions,
  alignment: LayerAlignment,
  margin = 16,
): CanvasLayer {
  if (layer.locked) return layer;
  switch (alignment) {
    case 'top':
      return { ...layer, y: layer.kind === 'headline' ? 0 : margin };
    case 'bottom':
      return {
        ...layer,
        y: Math.max(
          0,
          artboard.height - layer.height - (layer.kind === 'headline' ? 0 : margin),
        ),
      };
    case 'left':
      return { ...layer, x: layer.kind === 'headline' ? 0 : margin };
    case 'right':
      return {
        ...layer,
        x: Math.max(
          0,
          artboard.width - layer.width - (layer.kind === 'headline' ? 0 : margin),
        ),
      };
    case 'center':
      return {
        ...layer,
        x: Math.round((artboard.width - layer.width) / 2),
      };
    default:
      return layer;
  }
}

export function createNewCanvasLayer(
  kind: 'text' | 'shape' | 'image',
  artboard: ArtboardDimensions,
  count: number,
  options?: { imageSrc?: string; name?: string },
): CanvasLayer {
  const offset = (count % 5) * 14;
  if (kind === 'text') {
    return {
      id: `layer-text-${Date.now()}-${count}`,
      name: options?.name ?? `Text ${count}`,
      kind: 'text',
      x: Math.round((artboard.width - 180) / 2) + offset,
      y: Math.round(artboard.height * 0.42) + offset,
      width: 180,
      height: 44,
      rotation: 0,
      opacity: 100,
      fill: '#FFFFFF',
      stroke: '#141414',
      strokeWidth: 1,
      textColor: '#141414',
      text: 'Limited Offer',
      fontSize: 16,
      borderRadius: 10,
      visible: true,
      locked: false,
    };
  }
  if (kind === 'shape') {
    return {
      id: `layer-shape-${Date.now()}-${count}`,
      name: options?.name ?? `Shape ${count}`,
      kind: 'shape',
      x: Math.round((artboard.width - 110) / 2) + offset,
      y: Math.round(artboard.height * 0.34) + offset,
      width: 110,
      height: 76,
      rotation: 0,
      opacity: 90,
      fill: '#CFE3FF',
      stroke: '#141414',
      strokeWidth: 2,
      borderRadius: 14,
      visible: true,
      locked: false,
    };
  }
  return {
    id: `layer-image-${Date.now()}-${count}`,
    name: options?.name ?? `Sticker ${count}`,
    kind: 'image',
    x: Math.round((artboard.width - 120) / 2) + offset,
    y: Math.round(artboard.height * 0.28) + offset,
    width: 120,
    height: 120,
    rotation: 0,
    opacity: 100,
    fill: '#FAF8F4',
    stroke: '#141414',
    strokeWidth: 2,
    borderRadius: 14,
    imageSrc: options?.imageSrc,
    visible: true,
    locked: false,
  };
}

export function reorderCanvasLayers(
  layers: CanvasLayer[],
  layerId: string,
  direction: 'up' | 'down',
): CanvasLayer[] {
  const index = layers.findIndex((l) => l.id === layerId);
  if (index === -1) return layers;
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= layers.length) return layers;
  // Keep background anchored at the very bottom
  if (layers[index].kind === 'background' || layers[targetIndex].kind === 'background') {
    return layers;
  }
  const next = [...layers];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function createHistoryState(initial: CanvasLayer[]): CanvasHistoryState {
  return { past: [], present: initial, future: [] };
}

export function pushHistory(
  history: CanvasHistoryState,
  nextPresent: CanvasLayer[],
  maxPast = 40,
): CanvasHistoryState {
  const past = [...history.past, history.present].slice(-maxPast);
  return { past, present: nextPresent, future: [] };
}

export function undoHistory(history: CanvasHistoryState): CanvasHistoryState {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
}

export function redoHistory(history: CanvasHistoryState): CanvasHistoryState {
  if (history.future.length === 0) return history;
  const [next, ...rest] = history.future;
  return {
    past: [...history.past, history.present],
    present: next,
    future: rest,
  };
}

export function normalizeHexColor(raw: string, fallback: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(cleaned)) return cleaned;
  if (/^[0-9A-F]{6}$/.test(cleaned)) return `#${cleaned}`;
  return fallback;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function serializeArtboardToSvg(
  artboard: ArtboardDimensions,
  layers: CanvasLayer[],
): string {
  const renderOrder = [...layers].reverse().filter((l) => l.visible);
  const body = renderOrder
    .map((layer) => {
      const cx = layer.width / 2;
      const cy = layer.height / 2;
      const opacity = (layer.opacity / 100).toFixed(2);
      const transform = `translate(${Math.round(layer.x)}, ${Math.round(layer.y)}) rotate(${layer.rotation}, ${cx}, ${cy})`;
      const rx = layer.borderRadius ?? 0;

      if (layer.kind === 'background' || layer.kind === 'image') {
        const clipId = `clip-${layer.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
        const href = escapeXml(layer.imageSrc ?? '');
        const strokeAttr =
          layer.strokeWidth > 0
            ? `<rect x="0" y="0" width="${layer.width}" height="${layer.height}" rx="${rx}" fill="none" stroke="${escapeXml(layer.stroke)}" stroke-width="${layer.strokeWidth}" />`
            : '';
        return `<g transform="${transform}" opacity="${opacity}"><defs><clipPath id="${clipId}"><rect x="0" y="0" width="${layer.width}" height="${layer.height}" rx="${rx}" /></clipPath></defs><image href="${href}" width="${layer.width}" height="${layer.height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />${strokeAttr}</g>`;
      }

      if (layer.kind === 'shape') {
        return `<g transform="${transform}" opacity="${opacity}"><rect x="0" y="0" width="${layer.width}" height="${layer.height}" rx="${rx}" fill="${escapeXml(layer.fill)}" stroke="${escapeXml(layer.stroke)}" stroke-width="${layer.strokeWidth}" /></g>`;
      }

      const fontSize = layer.fontSize ?? (layer.kind === 'headline' ? 20 : 14);
      const textFill = escapeXml(layer.textColor ?? '#141414');
      const textContent = escapeXml(layer.text ?? layer.name);
      return `<g transform="${transform}" opacity="${opacity}"><rect x="0" y="0" width="${layer.width}" height="${layer.height}" rx="${rx}" fill="${escapeXml(layer.fill)}" stroke="${escapeXml(layer.stroke)}" stroke-width="${layer.strokeWidth}" /><text x="${cx}" y="${cy}" dominant-baseline="central" text-anchor="middle" fill="${textFill}" font-family="Bricolage Grotesque, DM Sans, sans-serif" font-size="${fontSize}" font-weight="600">${textContent}</text></g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${artboard.width} ${artboard.height}" width="${artboard.width}" height="${artboard.height}">${body}</svg>`;
}
