import assert from 'node:assert/strict';
import test from 'node:test';
import { BROKEN_COLOR_MANAGEMENT_FEATURE, configureWaylandColorManagement } from '../src/main/wayland-compat.js';

function fakeCommandLine(initial = '') {
  let value = initial;
  return {
    getSwitchValue(name) { return name === 'disable-features' ? value : ''; },
    appendSwitch(name, next) { if (name === 'disable-features') value = next; },
    get value() { return value; },
  };
}

test('disables broken Wayland color management on Linux', () => {
  const commandLine = fakeCommandLine();
  assert.equal(configureWaylandColorManagement(commandLine, { platform: 'linux' }), true);
  assert.equal(commandLine.value, BROKEN_COLOR_MANAGEMENT_FEATURE);
});

test('preserves existing disabled features and avoids duplicates', () => {
  const commandLine = fakeCommandLine('UseOzonePlatform, WaylandOverlayDelegation');
  assert.equal(configureWaylandColorManagement(commandLine, { platform: 'linux' }), true);
  assert.equal(commandLine.value, `UseOzonePlatform,WaylandOverlayDelegation,${BROKEN_COLOR_MANAGEMENT_FEATURE}`);
  assert.equal(configureWaylandColorManagement(commandLine, { platform: 'linux' }), false);
  assert.equal(commandLine.value, `UseOzonePlatform,WaylandOverlayDelegation,${BROKEN_COLOR_MANAGEMENT_FEATURE}`);
});

test('leaves non-Linux platforms untouched', () => {
  const commandLine = fakeCommandLine('ExistingFeature');
  assert.equal(configureWaylandColorManagement(commandLine, { platform: 'win32' }), false);
  assert.equal(commandLine.value, 'ExistingFeature');
});
