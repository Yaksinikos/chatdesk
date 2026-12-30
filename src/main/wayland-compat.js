export const BROKEN_COLOR_MANAGEMENT_FEATURE = 'WaylandWpColorManagerV1';

export function configureWaylandColorManagement(commandLine, { platform = process.platform } = {}) {
  if (platform !== 'linux' || !commandLine) return false;
  const existing = commandLine.getSwitchValue('disable-features') || '';
  const features = existing.split(',').map((feature) => feature.trim()).filter(Boolean);
  if (features.includes(BROKEN_COLOR_MANAGEMENT_FEATURE)) return false;
  commandLine.appendSwitch('disable-features', [...features, BROKEN_COLOR_MANAGEMENT_FEATURE].join(','));
  return true;
}
