import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignLayerOnArtboard,
  clampZoom,
  createHistoryState,
  createInitialCanvasLayers,
  createNewCanvasLayer,
  getArtboardDimensions,
  normalizeHexColor,
  pushHistory,
  redoHistory,
  reorderCanvasLayers,
  serializeArtboardToSvg,
  snapCoordinate,
  undoHistory,
} from './svgCanvasEditor';

test('artboard dimensions match every supported aspect ratio', () => {
  assert.deepEqual(getArtboardDimensions('1:1'), { width: 460, height: 460, ratio: '1:1' });
  assert.deepEqual(getArtboardDimensions('4:5'), { width: 440, height: 550, ratio: '4:5' });
  assert.deepEqual(getArtboardDimensions('9:16'), { width: 360, height: 640, ratio: '9:16' });
  assert.deepEqual(getArtboardDimensions('16:9'), { width: 640, height: 360, ratio: '16:9' });
  assert.deepEqual(getArtboardDimensions('2:3'), { width: 400, height: 600, ratio: '2:3' });
});

test('initial canvas layers include Brand Badge, Headline, and locked Background', () => {
  const layers = createInitialCanvasLayers({
    id: 'img-1',
    title: 'Editorial Product Hero',
    brand: 'Velo Nord',
    image: 'https://example.com/bike.jpg',
    ratio: '1:1',
    headline: '48-Mile Range. 24-lb Frame.',
    primaryCopy: 'Commuter copy',
    returnTo: '/social-preview',
  });

  assert.equal(layers.length, 3);
  assert.equal(layers[0].name, 'Brand Badge');
  assert.equal(layers[0].x, 24);
  assert.equal(layers[0].y, 24);
  assert.equal(layers[1].name, 'Headline');
  assert.equal(layers[1].y, 460 - 56);
  assert.equal(layers[2].name, 'Background');
  assert.equal(layers[2].locked, true);
});

test('snapping, zoom clamping, and layer alignment compute exact coordinates', () => {
  assert.equal(snapCoordinate(27, true, 8), 24);
  assert.equal(snapCoordinate(29, true, 8), 32);
  assert.equal(snapCoordinate(27, false, 8), 27);
  assert.equal(clampZoom(20), 50);
  assert.equal(clampZoom(260), 200);

  const artboard = getArtboardDimensions('1:1');
  const layers = createInitialCanvasLayers({
    id: 'img-1',
    title: 'Hero',
    brand: 'Velo Nord',
    image: 'https://example.com/bike.jpg',
    ratio: '1:1',
    headline: 'Headline',
    primaryCopy: 'Copy',
    returnTo: '/social-preview',
  });
  const badge = layers[0];
  assert.equal(alignLayerOnArtboard(badge, artboard, 'center').x, Math.round((460 - 124) / 2));
  assert.equal(alignLayerOnArtboard(badge, artboard, 'right').x, 460 - 124 - 16);
  assert.equal(alignLayerOnArtboard(badge, artboard, 'bottom').y, 460 - 40 - 16);
  // Locked background never moves
  assert.equal(alignLayerOnArtboard(layers[2], artboard, 'right').x, 0);
});

test('undo/redo history and layer reordering preserve background at bottom', () => {
  const artboard = getArtboardDimensions('1:1');
  const initial = createInitialCanvasLayers({
    id: 'img-1',
    title: 'Hero',
    brand: 'Velo Nord',
    image: 'https://example.com/bike.jpg',
    ratio: '1:1',
    headline: 'Headline',
    primaryCopy: 'Copy',
    returnTo: '/social-preview',
  });

  const reordered = reorderCanvasLayers(initial, initial[0].id, 'down');
  assert.equal(reordered[0].id, 'layer-headline-banner');
  assert.equal(reordered[1].id, 'layer-brand-badge');
  // Cannot move badge below locked background
  const blocked = reorderCanvasLayers(reordered, 'layer-brand-badge', 'down');
  assert.equal(blocked[2].id, 'layer-background');

  const added = [createNewCanvasLayer('shape', artboard, 1), ...initial];
  let history = createHistoryState(initial);
  history = pushHistory(history, added);
  assert.equal(history.present.length, 4);

  history = undoHistory(history);
  assert.equal(history.present.length, 3);

  history = redoHistory(history);
  assert.equal(history.present.length, 4);
});

test('SVG serializer escapes XML and omits hidden layers', () => {
  const artboard = getArtboardDimensions('1:1');
  const layers = createInitialCanvasLayers({
    id: 'img-1',
    title: 'Hero',
    brand: 'Velo & Co',
    image: 'https://example.com/bike.jpg',
    ratio: '1:1',
    headline: 'Fast <Light> Frame',
    primaryCopy: 'Copy',
    returnTo: '/social-preview',
  });
  const withHidden = layers.map((l) => (l.id === 'layer-headline-banner' ? { ...l, visible: false } : l));
  const svg = serializeArtboardToSvg(artboard, withHidden);

  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 460"'));
  assert.ok(svg.includes('Velo &amp; Co'));
  assert.ok(!svg.includes('Fast &lt;Light&gt; Frame'));
  assert.equal(normalizeHexColor('ffe27a', '#000000'), '#FFE27A');
  assert.equal(normalizeHexColor('invalid', '#141414'), '#141414');
});
