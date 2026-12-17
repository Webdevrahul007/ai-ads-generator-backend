import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EMPTY_STATE_SHORTCUTS,
  formatEmptyCountLabel,
  PAGE_EMPTY_STATE_PRESETS,
  resolveEmptyStateMode,
} from './emptyStates';

test('resolveEmptyStateMode distinguishes empty, no-matches, and populated states', () => {
  assert.equal(resolveEmptyStateMode(0, 0), 'empty');
  assert.equal(resolveEmptyStateMode(0), 'empty');
  assert.equal(resolveEmptyStateMode(-1, 0), 'empty');
  assert.equal(resolveEmptyStateMode(6, 0), 'no-matches');
  assert.equal(resolveEmptyStateMode(6, 3), 'populated');
  assert.equal(resolveEmptyStateMode(1), 'populated');
});

test('formatEmptyCountLabel handles singular, zero, plural, and custom plural forms', () => {
  assert.equal(formatEmptyCountLabel(0, 'saved asset'), '0 saved assets');
  assert.equal(formatEmptyCountLabel(1, 'saved asset'), '1 saved asset');
  assert.equal(formatEmptyCountLabel(12, 'saved asset'), '12 saved assets');
  assert.equal(formatEmptyCountLabel(0, 'story', 'stories'), '0 stories');
  assert.equal(formatEmptyCountLabel(-3, 'brand kit'), '0 brand kits');
});

test('DEFAULT_EMPTY_STATE_SHORTCUTS exposes the three reference quick-start destinations', () => {
  assert.equal(DEFAULT_EMPTY_STATE_SHORTCUTS.length, 3);
  assert.deepEqual(
    DEFAULT_EMPTY_STATE_SHORTCUTS.map((item) => ({ title: item.title, to: item.to })),
    [
      { title: 'UGC Video Ad', to: '/ugc-ads' },
      { title: 'AI Image Ad', to: '/ai-image-ads' },
      { title: 'SEO Blog Post', to: '/seo-blog-posts' },
    ],
  );
});

test('PAGE_EMPTY_STATE_PRESETS defines non-empty copy for every supported page state', () => {
  const keys = Object.keys(PAGE_EMPTY_STATE_PRESETS) as Array<keyof typeof PAGE_EMPTY_STATE_PRESETS>;
  assert.ok(keys.length >= 12);
  for (const key of keys) {
    const preset = PAGE_EMPTY_STATE_PRESETS[key];
    assert.ok(preset.title.trim().length > 0, `Preset ${key} must have a title`);
    assert.ok(preset.description.trim().length > 0, `Preset ${key} must have a description`);
    assert.ok(preset.primaryLabel.trim().length > 0, `Preset ${key} must have a primaryLabel`);
  }
});
