import React from 'react';
import type { ArtboardDimensions, CanvasLayer } from '../../../lib/svgCanvasEditor';

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

interface EditorSvgCanvasProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  artboard: ArtboardDimensions;
  zoom: number;
  renderOrderLayers: CanvasLayer[];
  selectedLayer: CanvasLayer | null;
  showGrid: boolean;
  snapGuides: { v: boolean; h: boolean };
  onLayerPointerDown: (event: React.PointerEvent<SVGGElement>, layer: CanvasLayer) => void;
  onResizePointerDown: (
    event: React.PointerEvent<SVGRectElement>,
    layer: CanvasLayer,
    corner: ResizeCorner,
  ) => void;
  onSvgPointerMove: (event: React.PointerEvent<SVGSVGElement>) => void;
  onSvgPointerUp: () => void;
}

function getArtboardStageMaxWidth(ratio: string): string {
  switch (ratio) {
    case '9:16':
      return 'max-w-[340px]';
    case '2:3':
      return 'max-w-[380px]';
    case '4:5':
      return 'max-w-[420px]';
    case '16:9':
      return 'max-w-[620px]';
    case '4:3':
      return 'max-w-[520px]';
    case '1:1':
    default:
      return 'max-w-[460px]';
  }
}

export function EditorSvgCanvas({
  svgRef,
  artboard,
  zoom,
  renderOrderLayers,
  selectedLayer,
  showGrid,
  snapGuides,
  onLayerPointerDown,
  onResizePointerDown,
  onSvgPointerMove,
  onSvgPointerUp,
}: EditorSvgCanvasProps) {
  return (
    <main className="lg:col-span-6 xl:col-span-7 bg-light-surface-container p-5 sm:p-10 flex items-center justify-center overflow-auto">
      <div
        id="artboard"
        data-ratio={artboard.ratio}
        className={`relative w-full ${getArtboardStageMaxWidth(
          artboard.ratio,
        )} rounded-md overflow-hidden bg-light-surface-card border border-light-outline-variant shadow-sm transition-transform duration-150`}
        style={{
          aspectRatio: `${artboard.width} / ${artboard.height}`,
          transform: `scale(${zoom / 100})`,
          transformOrigin: 'center center',
        }}
      >
        <svg
          ref={svgRef}
          id="svg-canvas-artboard"
          data-testid="svg-canvas-artboard"
          data-ratio={artboard.ratio}
          viewBox={`0 0 ${artboard.width} ${artboard.height}`}
          className="block w-full h-full select-none touch-none"
          onPointerMove={onSvgPointerMove}
          onPointerUp={onSvgPointerUp}
          onPointerCancel={onSvgPointerUp}
        >
          {/* Render all visible layers bottom-to-top */}
          {renderOrderLayers.map((layer) => {
            if (!layer.visible) return null;
            const cx = layer.width / 2;
            const cy = layer.height / 2;
            const rx = layer.borderRadius ?? 0;
            const clipId = `canvas-clip-${layer.id}`;
            const transform = `translate(${layer.x}, ${layer.y}) rotate(${layer.rotation}, ${cx}, ${cy})`;
            const cursorClass = layer.locked ? 'cursor-default' : 'cursor-move';

            return (
              <g
                key={layer.id}
                data-testid={`svg-layer-${layer.id}`}
                data-layer-name={layer.name}
                transform={transform}
                opacity={layer.opacity / 100}
                className={cursorClass}
                onPointerDown={(e) => onLayerPointerDown(e, layer)}
              >
                <defs>
                  <clipPath id={clipId}>
                    <rect x={0} y={0} width={layer.width} height={layer.height} rx={rx} />
                  </clipPath>
                </defs>

                {(layer.kind === 'background' || layer.kind === 'image') && (
                  <>
                    <rect
                      x={0}
                      y={0}
                      width={layer.width}
                      height={layer.height}
                      rx={rx}
                      fill={layer.fill}
                    />
                    {layer.imageSrc && (
                      <image
                        href={layer.imageSrc}
                        x={0}
                        y={0}
                        width={layer.width}
                        height={layer.height}
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#${clipId})`}
                      />
                    )}
                    {layer.strokeWidth > 0 && (
                      <rect
                        x={0}
                        y={0}
                        width={layer.width}
                        height={layer.height}
                        rx={rx}
                        fill="none"
                        stroke={layer.stroke}
                        strokeWidth={layer.strokeWidth}
                      />
                    )}
                  </>
                )}

                {layer.kind === 'shape' && (
                  <rect
                    x={0}
                    y={0}
                    width={layer.width}
                    height={layer.height}
                    rx={rx}
                    fill={layer.fill}
                    stroke={layer.stroke}
                    strokeWidth={layer.strokeWidth}
                  />
                )}

                {(layer.kind === 'badge' ||
                  layer.kind === 'headline' ||
                  layer.kind === 'text') && (
                  <>
                    <rect
                      x={0}
                      y={0}
                      width={layer.width}
                      height={layer.height}
                      rx={rx}
                      fill={layer.fill}
                      stroke={layer.stroke}
                      strokeWidth={layer.strokeWidth}
                    />
                    <text
                      x={cx}
                      y={cy}
                      dominantBaseline="central"
                      textAnchor="middle"
                      clipPath={`url(#${clipId})`}
                      fill={layer.textColor ?? '#141414'}
                      fontFamily='"Bricolage Grotesque", "DM Sans", sans-serif'
                      fontSize={layer.fontSize ?? (layer.kind === 'headline' ? 20 : 14)}
                      fontWeight={600}
                    >
                      {layer.text ?? layer.name}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* 3x3 Rule-of-Thirds Grid Overlay */}
          {showGrid && (
            <g id="canvas-grid-overlay" data-testid="canvas-grid-overlay" pointerEvents="none">
              <line
                x1={artboard.width / 3}
                y1={0}
                x2={artboard.width / 3}
                y2={artboard.height}
                stroke="#FFFFFF"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              <line
                x1={(artboard.width * 2) / 3}
                y1={0}
                x2={(artboard.width * 2) / 3}
                y2={artboard.height}
                stroke="#FFFFFF"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              <line
                x1={0}
                y1={artboard.height / 3}
                x2={artboard.width}
                y2={artboard.height / 3}
                stroke="#FFFFFF"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
              <line
                x1={0}
                y1={(artboard.height * 2) / 3}
                x2={artboard.width}
                y2={(artboard.height * 2) / 3}
                stroke="#FFFFFF"
                strokeOpacity={0.35}
                strokeWidth={1}
              />
            </g>
          )}

          {/* Active Center Snap Guides */}
          {snapGuides.v && (
            <line
              x1={artboard.width / 2}
              y1={0}
              x2={artboard.width / 2}
              y2={artboard.height}
              stroke="#EB6308"
              strokeWidth={1.25}
              strokeDasharray="4 4"
              pointerEvents="none"
            />
          )}
          {snapGuides.h && (
            <line
              x1={0}
              y1={artboard.height / 2}
              x2={artboard.width}
              y2={artboard.height / 2}
              stroke="#EB6308"
              strokeWidth={1.25}
              strokeDasharray="4 4"
              pointerEvents="none"
            />
          )}

          {/* Interactive Selection Bounding Box & 4 Corner Handles */}
          {selectedLayer && selectedLayer.visible && !selectedLayer.locked && (
            <g
              id="selected-svg-overlay"
              transform={`translate(${selectedLayer.x}, ${selectedLayer.y}) rotate(${selectedLayer.rotation}, ${
                selectedLayer.width / 2
              }, ${selectedLayer.height / 2})`}
            >
              <rect
                x={-2}
                y={-2}
                width={selectedLayer.width + 4}
                height={selectedLayer.height + 4}
                rx={Math.max(0, (selectedLayer.borderRadius ?? 0) > 0 ? 6 : 0)}
                fill="none"
                stroke="#141414"
                strokeWidth={1.5}
                pointerEvents="none"
              />
              {(
                [
                  { corner: 'nw' as const, x: -6, y: -6, cursor: 'cursor-nwse-resize' },
                  {
                    corner: 'ne' as const,
                    x: selectedLayer.width - 2,
                    y: -6,
                    cursor: 'cursor-nesw-resize',
                  },
                  {
                    corner: 'sw' as const,
                    x: -6,
                    y: selectedLayer.height - 2,
                    cursor: 'cursor-nesw-resize',
                  },
                  {
                    corner: 'se' as const,
                    x: selectedLayer.width - 2,
                    y: selectedLayer.height - 2,
                    cursor: 'cursor-nwse-resize',
                  },
                ] as const
              ).map((handle) => (
                <rect
                  key={handle.corner}
                  x={handle.x}
                  y={handle.y}
                  width={8}
                  height={8}
                  fill="#FFFFFF"
                  stroke="#141414"
                  strokeWidth={1.5}
                  className={handle.cursor}
                  onPointerDown={(e) => onResizePointerDown(e, selectedLayer, handle.corner)}
                />
              ))}
            </g>
          )}
        </svg>
      </div>
    </main>
  );
}
