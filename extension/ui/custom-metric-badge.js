export function customMetricBadge(formula) {
  const badge = document.createElement(formula ? 'summary' : 'span');
  badge.className = 'metric-custom';
  badge.textContent = 'Custom';
  badge.title = formula || 'Meta did not expose a formula for this metric.';
  if (!formula) return badge;
  badge.setAttribute('aria-label', 'Custom metric formula');
  const details = document.createElement('details');
  details.className = 'metric-formula';
  const value = document.createElement('small');
  value.textContent = formula;
  details.append(badge, value);
  return details;
}
