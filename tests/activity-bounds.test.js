import assert from 'node:assert/strict';
import test from 'node:test';
import { ACTIVITY_MARGIN, ACTIVITY_WIDTH, computeActivityBounds } from '../src/main/activity-bounds.js';

test('activity overlay is anchored to the bottom-right of its parent content area', () => {
  assert.deepEqual(computeActivityBounds({ parentWidth: 1280, parentHeight: 820, width: 410, height: 140 }), {
    x: 1280 - 410 - ACTIVITY_MARGIN,
    y: 820 - 140 - ACTIVITY_MARGIN,
    width: 410,
    height: 140,
  });
  assert.equal(ACTIVITY_WIDTH, 410);
});

test('activity overlay stays within small parent bounds without negative coordinates', () => {
  const bounds = computeActivityBounds({ parentWidth: 300, parentHeight: 90, height: 120 });
  assert.equal(bounds.x, ACTIVITY_MARGIN);
  assert.equal(bounds.y, ACTIVITY_MARGIN);
  assert.equal(bounds.width, ACTIVITY_WIDTH);
  assert.equal(bounds.height, 120);
});

test('activity overlay follows height changes and keeps a fixed margin', () => {
  const bounds = computeActivityBounds({ parentWidth: 800, parentHeight: 600, height: 250 });
  assert.equal(bounds.x, 800 - ACTIVITY_WIDTH - ACTIVITY_MARGIN);
  assert.equal(bounds.y, 600 - 250 - ACTIVITY_MARGIN);
});

test('activity overlay accepts the getContentSize tuple directly', () => {
  const [parentWidth, parentHeight] = [1280, 820];
  assert.deepEqual(computeActivityBounds({ parentWidth, parentHeight, width: ACTIVITY_WIDTH, height: 140 }), {
    x: 1280 - ACTIVITY_WIDTH - ACTIVITY_MARGIN,
    y: 820 - 140 - ACTIVITY_MARGIN,
    width: ACTIVITY_WIDTH,
    height: 140,
  });
});

test('activity overlay guards non-finite parent dimensions', () => {
  const bounds = computeActivityBounds({ parentWidth: undefined, parentHeight: NaN, height: 140 });
  assert.equal(bounds.x, ACTIVITY_MARGIN);
  assert.equal(bounds.y, ACTIVITY_MARGIN);
  assert.equal(bounds.width, ACTIVITY_WIDTH);
  assert.equal(bounds.height, 140);
});
